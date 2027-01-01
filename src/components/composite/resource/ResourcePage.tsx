// A config-driven CRUD page: a list (DataTable) with search, filters and paging,
// plus create / view / edit / archive / restore modals — all described by one
// declarative `ResourceUiSpec` (columns, fields, filters, labels, REST endpoints).
// It talks to a REST resource exposing list / create / get / update / delete /
// restore over `basePath`.
//
// Everything application-specific is injected via the `host` prop — the page-shell
// layout, a permission check, per-request init (auth headers / credentials), a
// refetch trigger, and any extra header actions — so the component carries no
// app, transport, or auth assumptions of its own.
import {
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onCleanup,
  Show,
  type Component,
  type JSX,
} from "solid-js";
import { createStore } from "solid-js/store";
import Plus from "../../../icons/plus";
import Archive from "../../../icons/archive";
import ArchiveRestore from "../../../icons/archive-restore";
import Pencil from "../../../icons/pencil";
import TriangleAlert from "../../../icons/triangle-alert";
import SegmentedFilter from "../../base/SegmentedFilter";
import Button from "../../base/Button";
import Modal, { ModalBody, ModalFooter } from "../../base/Modal";
import ModalHeader from "../../base/ModalHeader";
import DataTable, {
  type DataTableColumn,
  type FetchParams,
  type FetchResult,
} from "../../base/DataTable";
import { confirm } from "../../../utils/confirm";
import {
  buildListQuery,
  emptyFormValues,
  endpoints,
  formToBody,
  initialFilterState,
  rowToFormValues,
  validateForm,
  type ResourceRow,
  type ResourceUiSpec,
} from "./spec";
import { renderCell } from "./cells";
import { ResourceModalForm } from "./ResourceModalForm";
import { ResourceEntityDetail } from "./ResourceEntityDetail";
import { ensureResourceModalStyles } from "./resource-modal-styles";
import SyncStatusIcon, { syncStateOf } from "../../base/SyncStatusIcon";
import { createPendingChanges, pendingByRef, pendingCreates } from "../pending-changes";
import type { PendingChange } from "../OfflinePending";

/**
 * Application-specific dependencies injected by the consumer. The component holds
 * no transport, auth, tenancy or layout assumptions of its own — they all arrive
 * here. Only `PageShell` is required; the rest default to permissive no-ops.
 */
export interface ResourcePageHost {
  /** Page-shell layout: a heading area + an actions slot wrapping the body. */
  PageShell: Component<{
    title: string;
    subtitle?: string;
    actions?: JSX.Element;
    children: JSX.Element;
  }>;
  /** Permission check against the spec's permission keys. Defaults to allow-all. */
  can?: (permission: string) => boolean;
  /**
   * `RequestInit` merged into every request the page makes — the seam for auth
   * headers, credentials, or any per-tenant header. Called per request so it can
   * read live context. The component adds only `method` and (on writes) the JSON
   * `Content-Type` + body on top of what this returns.
   */
  requestInit?: () => RequestInit;
  /** Reactive value; when it changes the list resets to page 1 and refetches. */
  refetchKey?: () => unknown;
  /**
   * Render extra header actions before the built-in create button. A function
   * (not a pre-created element) so it runs inside this component's render scope —
   * a pre-created element would re-run outside it if the host object is rebuilt.
   */
  headerActions?: () => JSX.Element;
}

export interface ResourcePageProps<T extends ResourceRow> {
  spec: ResourceUiSpec;
  host: ResourcePageHost;
  /** Test seam: override the fetch implementation (defaults to window.fetch). */
  fetchImpl?: typeof fetch;
  /** The plugin name: rows saved on the device but not uploaded get a sync icon, and new ones list first. */
  offlinePlugin?: string;
  /** The values a waiting save shows in its row (names, not ids). Defaults to the saved body. */
  offlineRow?: (body: Record<string, unknown>) => Record<string, unknown>;
  /** Columns only the server can fill (codes, numbers): a waiting row shows "TBA" there. */
  offlineTba?: readonly string[];
}

type RefetchApi = { refetch: () => void; resetAndRefetch: () => void };

/** Matches the host's offline read-cache miss answer (503, `X-Ks-Offline: miss`). */
const OFFLINE_MISS_MESSAGE = "Not on this device yet. Connect to load it.";
const LIST_ERROR_FALLBACK = "Could not load this list. Try again.";

// an empty answer, so the table reaches its empty state and shows the list error there
const emptyList = (): FetchResult<ResourceRow> => ({ data: [], total: 0 });

type ListError = { message: string; offlineMiss: boolean };

async function listErrorFrom(res: Response, fallback: string): Promise<ListError> {
  const body = (await res.json().catch(() => ({}))) as { error?: unknown; code?: unknown };
  const offlineMiss =
    res.headers.get("X-Ks-Offline") === "miss" || body.code === "offline-miss";
  const message = typeof body.error === "string" && body.error ? body.error : "";
  return {
    offlineMiss,
    message: message || (offlineMiss ? OFFLINE_MISS_MESSAGE : fallback),
  };
}

export function ResourcePage<T extends ResourceRow>(
  props: ResourcePageProps<T>
) {
  ensureResourceModalStyles();
  const spec = props.spec;
  const ep = endpoints(spec);
  const doFetch =
    props.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  // Read the host config ONCE so the component is robust against a consumer
  // passing an inline `host={{...}}` literal (which Solid re-evaluates on each
  // `props.host.*` access — re-instantiating headerActions outside render scope).
  const {
    PageShell,
    can: hostCan,
    requestInit: hostRequestInit,
    refetchKey,
    headerActions,
  } = props.host;
  const can = (key: string) => hostCan?.(key) ?? true;
  const canView = () => can(spec.permissions.view);
  const canCreate = () => can(spec.permissions.create ?? spec.permissions.edit[0]);
  const canEdit = () => spec.permissions.edit.some(can);
  const canDelete = () => can(spec.permissions.delete);
  const canRestore = () => can(spec.permissions.restore ?? spec.permissions.delete);

  /** Merge the host's per-request init (headers/credentials) with method + body. */
  function reqInit(extra?: RequestInit): RequestInit {
    const base = hostRequestInit?.() ?? {};
    return {
      ...base,
      ...extra,
      headers: {
        ...(base.headers as Record<string, string> | undefined),
        ...(extra?.headers as Record<string, string> | undefined),
      },
    };
  }

  const [filterState, setFilterState] = createStore<Record<string, string>>(
    initialFilterState(spec)
  );
  let refetchFn: RefetchApi | undefined;

  const [detailId, setDetailId] = createSignal<number | null>(null);
  const [detailRow, setDetailRow] = createSignal<ResourceRow | null>(null);
  const [detailLoading, setDetailLoading] = createSignal(false);
  const [detailError, setDetailError] = createSignal("");
  const [editing, setEditing] = createSignal(false);
  const [createOpen, setCreateOpen] = createSignal(false);
  const createFormId = `ksui-resource-create-${createUniqueId()}`;
  const editFormId = `ksui-resource-edit-${createUniqueId()}`;
  let detailReqToken = 0;

  const [form, setForm] = createStore<Record<string, string>>(
    emptyFormValues(spec)
  );
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal("");
  const [listError, setListError] = createSignal<ListError | null>(null);
  // a failed list reloads once the connection returns
  const onOnline = () => {
    if (listError()) refetchFn?.refetch();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("online", onOnline);
    onCleanup(() => window.removeEventListener("online", onOnline));
  }
  const listErrorState = () => {
    const e = listError();
    return (
      <span
        role="status"
        data-testid={`${spec.testIdPrefix}-list-error`}
        data-offline={e?.offlineMiss ? "miss" : undefined}
      >
        {e?.message}
      </span>
    );
  };
  const setValue = (key: string, value: string) => setForm(key, value);

  function resetForm() {
    setForm(emptyFormValues(spec));
    setError("");
  }
  function populateForm(row: ResourceRow) {
    setForm(rowToFormValues(spec, row));
    setError("");
  }

  async function openDetail(id: number) {
    const token = ++detailReqToken;
    // Open the modal synchronously on frame 0 before fetching the record.
    setDetailId(id);
    setDetailRow(null);
    setDetailError("");
    setDetailLoading(true);
    setEditing(false);
    setError("");
    try {
      const res = await doFetch(ep.one(id), reqInit());
      if (token !== detailReqToken || detailId() !== id) return;
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: unknown };
        const message =
          typeof body.error === "string" && body.error
            ? body.error
            : "Could not load details. Try again.";
        setDetailError(message);
        return;
      }
      const row = (await res.json()) as ResourceRow;
      if (token !== detailReqToken || detailId() !== id) return;
      setDetailRow(row);
    } catch {
      if (token !== detailReqToken || detailId() !== id) return;
      setDetailError(spec.labels.networkError);
    } finally {
      if (token === detailReqToken && detailId() === id) {
        setDetailLoading(false);
      }
    }
  }

  function closeDetail() {
    detailReqToken++;
    setDetailId(null);
    setDetailRow(null);
    setDetailLoading(false);
    setDetailError("");
    setEditing(false);
    setError("");
  }

  function startEdit() {
    const row = detailRow();
    if (!row) return;
    populateForm(row);
    setEditing(true);
  }

  async function submit(
    method: "POST" | "PUT",
    url: string,
    fallback: string,
    onOk: (row: ResourceRow) => void,
    ref?: number
  ) {
    const msg = validateForm(spec, form);
    if (msg) {
      setError(msg);
      return;
    }
    setSaving(true);
    setError("");
    const body = formToBody(spec, form);
    // What this list shows for the record while it waits on the device; the host keeps it local.
    const offlineRow = props.offlinePlugin
      ? encodeURIComponent(JSON.stringify(props.offlineRow ? props.offlineRow(body) : body))
      : undefined;
    try {
      const res = await doFetch(
        url,
        reqInit({
          method,
          // The ref lets a host that keeps the save on the device mark this row.
          headers: {
            "Content-Type": "application/json",
            ...(ref === undefined ? {} : { "X-Ks-Offline-Ref": String(ref) }),
            ...(offlineRow === undefined ? {} : { "X-Ks-Offline-Row": offlineRow }),
          },
          body: JSON.stringify(body),
        })
      );
      // create allows the idempotent-200 path; both treat non-ok as an error
      if (!res.ok && !(method === "POST" && res.status === 200)) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || fallback);
        return;
      }
      onOk(await res.json().catch(() => ({})));
      refetchFn?.refetch();
    } catch {
      setError(spec.labels.networkError);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate() {
    await submit("POST", ep.create, spec.labels.createErrorFallback, () => {
      setCreateOpen(false);
      resetForm();
    });
  }

  async function handleUpdate() {
    const row = detailRow();
    if (!row) return;
    await submit(
      "PUT",
      ep.one(row.id),
      spec.labels.updateErrorFallback,
      (updated) => {
        if (updated && typeof updated.id === "number") setDetailRow(updated);
        setEditing(false);
      },
      row.id
    );
  }

  async function handleArchive(id: number) {
    if (
      !(await confirm({
        title: spec.labels.archiveTitle,
        message: spec.labels.archiveMessage,
        confirmLabel: spec.labels.archiveConfirm,
        danger: true,
      }))
    )
      return;
    try {
      const res = await doFetch(ep.one(id), reqInit({ method: "DELETE" }));
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to archive item");
        return;
      }
      closeDetail();
      refetchFn?.refetch();
    } catch {
      setError(spec.labels.networkError);
    }
  }

  async function handleRestore(id: number) {
    try {
      const res = await doFetch(ep.restore(id), reqInit({ method: "PATCH" }));
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to restore item");
        return;
      }
      setDetailRow(await res.json());
      refetchFn?.refetch();
    } catch {
      setError(spec.labels.networkError);
    }
  }

  // Saves that wait on this device: new ones show as rows only here, edits mark their row.
  const pending = createPendingChanges(() => props.offlinePlugin ?? "");
  const edits = () => pendingByRef(pending());
  // Memo: the list reloads only when the count of waiting saves really changes.
  const pendingCount = createMemo(() => pending().length);
  const DEVICE_ROW = "__pendingChange";
  const deviceChange = (row: ResourceRow) =>
    (row as Record<string, unknown>)[DEVICE_ROW] as PendingChange | undefined;
  const withDeviceRows = (rows: ResourceRow[]): ResourceRow[] => [
    ...pendingCreates(pending()).map(
      (c, i) => ({ ...(c.row ?? {}), id: -(i + 1), [DEVICE_ROW]: c }) as ResourceRow,
    ),
    ...rows,
  ];
  const titleKey = spec.columns.find((c) => c.render.type === "title")?.key;

  const columns: DataTableColumn<ResourceRow>[] = spec.columns.map((c) => ({
    data: c.key,
    title: c.title,
    orderable: c.orderable ?? false,
    render: (_v, _t, row) => {
      const device = deviceChange(row);
      if (device) {
        if (props.offlineTba?.includes(c.key)) return <span class="text-[var(--ks-fg-muted,#a1a1aa)] text-sm">TBA</span>;
        if (c.key !== titleKey) return renderCell(spec, c, row, openDetail);
        // Not a button: there is no saved record to open yet.
        return (
          <span class="inline-flex items-center gap-1.5 text-[var(--ks-fg,#ffffff)]">
            {String(row[c.key] ?? device.label ?? device.action)}
            <SyncStatusIcon state={syncStateOf(device.status)} />
          </span>
        );
      }
      const edit = edits().get(String(row.id));
      // A waiting edit shows the values the person saved, not the old ones.
      const shown = edit?.row ? ({ ...row, ...edit.row, id: row.id } as ResourceRow) : row;
      if (!edit || c.key !== titleKey) return renderCell(spec, c, shown, openDetail);
      return (
        <span class="inline-flex items-center gap-1.5">
          {renderCell(spec, c, shown, openDetail)}
          <SyncStatusIcon state={syncStateOf(edit.status)} />
        </span>
      );
    },
  }));

  return (
    <Show when={canView()}>
      <PageShell
        title={spec.title}
        subtitle={spec.subtitle}
        actions={
          <>
            {headerActions?.()}
            <Show when={canCreate()}>
              <Button
                intent="primary"
                variant="clip1"
                icon={Plus}
                data-testid={`${spec.testIdPrefix}-add-btn`}
                onClick={() => {
                  resetForm();
                  setCreateOpen(true);
                }}
              >
                {spec.labels.add}
              </Button>
            </Show>
          </>
        }
      >
        <DataTable<ResourceRow>
          refetchKey={() => {
            // A change that leaves the device is now a server row: read the list again.
            void pendingCount();
            return refetchKey?.();
          }}
          transformRows={props.offlinePlugin ? withDeviceRows : undefined}
          fetchFn={async (
            params: FetchParams
          ): Promise<FetchResult<ResourceRow>> => {
            const q = buildListQuery(spec, params, filterState);
            let res: Response;
            try {
              res = await doFetch(`${ep.list}?${q}`, reqInit());
            } catch {
              setListError({ message: spec.labels.networkError, offlineMiss: false });
              return emptyList();
            }
            if (!res.ok) {
              const e = await listErrorFrom(
                res,
                spec.labels.listErrorFallback ?? LIST_ERROR_FALLBACK
              );
              setListError(e);
              return emptyList();
            }
            const result = (await res.json()) as FetchResult<ResourceRow>;
            setListError(null);
            return result;
          }}
          columns={columns}
          searching={true}
          ordering={true}
          paging={true}
          pageLength={props.spec.pageLength}
          lengthMenu={props.spec.lengthMenu ? [...props.spec.lengthMenu] : undefined}
          searchPlaceholder={spec.labels.searchPlaceholder}
          emptyMessage={spec.labels.empty}
          noResultsMessage={listError()?.message ?? spec.labels.noResults}
          emptyContent={listError() ? listErrorState : undefined}
          filters={
            <div class="flex items-center gap-2 flex-wrap">
              <For each={props.spec.filters ?? []}>
                {(f) =>
                  f.type === "segmented" ? (
                    <SegmentedFilter
                      options={[...f.options]}
                      value={filterState[f.param] ?? f.default}
                      onChange={(v: string) => setFilterState(f.param, v)}
                      testIdPrefix={f.testIdPrefix}
                    />
                  ) : (
                    <select
                      value={filterState[f.param] ?? f.default}
                      onChange={(e) =>
                        setFilterState(f.param, e.currentTarget.value)
                      }
                      class="rounded-lg border border-[var(--ks-border,rgba(39,39,42,0.5))] bg-[var(--ks-input-bg,#18181b)] px-3 py-1.5 text-xs text-[var(--ks-fg-muted,#a1a1aa)] cursor-pointer"
                    >
                      <For each={f.options}>
                        {(o) => <option value={o.value}>{o.label}</option>}
                      </For>
                    </select>
                  )
                }
              </For>
            </div>
          }
          onRefetch={(api) => {
            refetchFn = api;
          }}
        />
      </PageShell>

      {/* Create modal */}
      <Show when={createOpen()}>
        <Modal
          onClose={() => {
            setCreateOpen(false);
            resetForm();
          }}
          size="2xl"
          ariaLabel={spec.labels.createTitle}
        >
          <div
            data-testid={`${spec.testIdPrefix}-create-modal`}
            class="ksui-resource-modal-shell flex flex-col flex-1 min-h-0 overflow-hidden"
          >
            <ModalHeader
              title={spec.labels.createTitle}
              onClose={() => {
                setCreateOpen(false);
                resetForm();
              }}
            />
            <ModalBody data-testid={`${spec.testIdPrefix}-create-body`}>
              <ResourceModalForm
                spec={spec}
                formId={createFormId}
                values={form}
                setValue={setValue}
                error={error()}
                onSubmit={handleCreate}
              />
            </ModalBody>
            <ModalFooter data-testid={`${spec.testIdPrefix}-create-footer`}>
              <Button
                type="button"
                intent="secondary"
                variant="ghost"
                class="ksui-resource-footer-btn ksui-resource-footer-btn--ghost"
                onClick={() => {
                  setCreateOpen(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                intent="primary"
                variant="clip1"
                class="ksui-resource-footer-btn ksui-resource-footer-btn--primary"
                disabled={saving()}
                onClick={handleCreate}
                data-testid={`${spec.testIdPrefix}-form-submit`}
              >
                {spec.labels.createSubmit}
              </Button>
            </ModalFooter>
          </div>
        </Modal>
      </Show>

      {/* Detail / edit modal */}
      <Show when={detailId() !== null}>
        <Modal
          onClose={closeDetail}
          size="2xl"
          ariaLabel={editing() ? spec.labels.editTitle : "Details"}
        >
          <div
            data-testid={`${spec.testIdPrefix}-detail-modal`}
            class="ksui-resource-modal-shell flex flex-col flex-1 min-h-0 overflow-hidden"
          >
            <ModalHeader
              title={() => (
                <Show
                  when={!detailLoading()}
                  fallback={
                    <span
                      class="inline-block h-5 w-40 rounded bg-[var(--ks-surface-raised,#1a1a1a)] animate-pulse motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  }
                >
                  <span class="truncate">
                    {editing()
                      ? spec.labels.editTitle
                      : detailRow()
                        ? String(detailRow()![spec.labels.titleField] ?? "")
                        : "Details"}
                  </span>
                </Show>
              )}
              onClose={closeDetail}
            />
            <ModalBody data-testid={`${spec.testIdPrefix}-detail-body`}>
              <Show when={detailLoading()}>
                <div
                  class="space-y-5"
                  role="status"
                  aria-busy="true"
                  aria-label="Loading"
                  data-testid={`${spec.testIdPrefix}-detail-skeleton`}
                >
                  <div class="flex items-center gap-3 border-b border-[var(--ks-border,rgba(39,39,42,0.5))] pb-4">
                    <div class="h-10 w-10 rounded-full bg-[var(--ks-surface-raised,#1a1a1a)] animate-pulse motion-reduce:animate-none shrink-0" />
                    <div class="space-y-1.5 flex-1">
                      <div class="h-4 w-44 rounded bg-[var(--ks-surface-raised,#1a1a1a)] animate-pulse motion-reduce:animate-none" />
                      <div class="h-3 w-24 rounded bg-[var(--ks-surface-raised,#1a1a1a)] animate-pulse motion-reduce:animate-none" />
                    </div>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                    <For each={Array.from({ length: Math.max(spec.detail.length, 4) })}>
                      {() => (
                        <div class="space-y-1.5 border-b border-[var(--ks-border,rgba(39,39,42,0.5))] pb-2.5">
                          <div class="h-3 w-20 rounded bg-[var(--ks-surface-raised,#1a1a1a)] animate-pulse motion-reduce:animate-none" />
                          <div class="h-4 w-3/4 rounded bg-[var(--ks-surface-raised,#1a1a1a)] animate-pulse motion-reduce:animate-none" />
                        </div>
                      )}
                    </For>
                  </div>
                </div>
              </Show>
              <Show when={!detailLoading() && detailError()}>
                <div
                  role="alert"
                  data-testid={`${spec.testIdPrefix}-detail-error`}
                  class="flex items-start justify-between gap-3 rounded-md border border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] px-3 py-2.5 text-sm text-[var(--ks-danger-fg,#f87171)]"
                >
                  <div class="flex items-start gap-2 min-w-0">
                    <TriangleAlert size={16} class="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{detailError()}</span>
                  </div>
                  <Button
                    intent="secondary"
                    variant="ghost"
                    onClick={() => {
                      const id = detailId();
                      if (id !== null) void openDetail(id);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              </Show>
              <Show when={!detailLoading() && !detailError() && detailRow()}>
                {(row) => (
                  <>
                    <Show when={!editing() && error()}>
                      <div
                        role="alert"
                        class="mb-4 flex items-start gap-2 rounded-md border border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] px-3 py-2 text-sm text-[var(--ks-danger-fg,#f87171)]"
                      >
                        <TriangleAlert size={16} class="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{error()}</span>
                      </div>
                    </Show>
                    <Show
                      when={editing()}
                      fallback={
                        <ResourceEntityDetail
                          titleField={spec.labels.titleField}
                          rows={spec.detail}
                          row={row()}
                        />
                      }
                    >
                      <ResourceModalForm
                        spec={spec}
                        formId={editFormId}
                        values={form}
                        setValue={setValue}
                        error={error()}
                        onSubmit={handleUpdate}
                      />
                    </Show>
                  </>
                )}
              </Show>
            </ModalBody>
            <ModalFooter
              data-testid={`${spec.testIdPrefix}-detail-footer`}
              class="ksui-resource-footer-between justify-between"
            >
              <Show
                when={!detailLoading() && !detailError() && detailRow()}
                fallback={
                  <div class="ksui-resource-footer-end flex w-full justify-end">
                    <Button
                      type="button"
                      intent="secondary"
                      variant="ghost"
                      class="ksui-resource-footer-btn ksui-resource-footer-btn--ghost"
                      onClick={closeDetail}
                    >
                      Close
                    </Button>
                  </div>
                }
              >
                {(row) => (
                  <Show
                    when={!editing()}
                    fallback={
                      <div class="ksui-resource-footer-end flex w-full justify-end gap-2">
                        <Button
                          type="button"
                          intent="secondary"
                          variant="ghost"
                          class="ksui-resource-footer-btn ksui-resource-footer-btn--ghost"
                          onClick={() => setEditing(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          intent="primary"
                          variant="clip1"
                          class="ksui-resource-footer-btn ksui-resource-footer-btn--primary"
                          disabled={saving()}
                          onClick={handleUpdate}
                          data-testid={`${spec.testIdPrefix}-form-submit`}
                        >
                          {spec.labels.editSubmit}
                        </Button>
                      </div>
                    }
                  >
                    <div class="ksui-resource-footer-group flex items-center gap-2 min-w-0">
                      <Show when={row()[spec.softDeleteField] ? canDelete() : canRestore()}>
                        {row()[spec.softDeleteField] ? (
                          <Button
                            type="button"
                            intent="danger"
                            variant="ghost"
                            class="ksui-resource-footer-btn ksui-resource-footer-btn--danger"
                            icon={Archive}
                            onClick={() => handleArchive(row().id)}
                            title="Archive"
                            aria-label="Archive"
                          >
                            Archive
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            intent="secondary"
                            variant="ghost"
                            class="ksui-resource-footer-btn ksui-resource-footer-btn--ghost"
                            icon={ArchiveRestore}
                            onClick={() => handleRestore(row().id)}
                            title="Restore"
                            aria-label="Restore"
                          >
                            Restore
                          </Button>
                        )}
                      </Show>
                    </div>
                    <div class="ksui-resource-footer-actions flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        intent="secondary"
                        variant="ghost"
                        class="ksui-resource-footer-btn ksui-resource-footer-btn--ghost"
                        onClick={closeDetail}
                      >
                        Close
                      </Button>
                      <Show when={canEdit()}>
                        <Button
                          type="button"
                          intent="primary"
                          variant="clip1"
                          class="ksui-resource-footer-btn ksui-resource-footer-btn--primary"
                          icon={Pencil}
                          onClick={startEdit}
                          title="Edit"
                          aria-label="Edit"
                        >
                          Edit
                        </Button>
                      </Show>
                    </div>
                  </Show>
                )}
              </Show>
            </ModalFooter>
          </div>
        </Modal>
      </Show>
    </Show>
  );
}
