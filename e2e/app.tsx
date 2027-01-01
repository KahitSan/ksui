/* @refresh reload */
import { render } from "solid-js/web";
import { createSignal } from "solid-js";
import Modal, { ModalBody, ModalFooter } from "../src/components/base/Modal";
import DatePicker from "../src/components/base/DatePicker";
import {
  DataTable,
  type DataTableColumn,
} from "../src/components/base/DataTable";
import ExpandableCell from "../src/components/base/ExpandableCell";
import ComboBox from "../src/components/composite/ComboBox";
import SearchableSelect, {
  type SearchableOption,
} from "../src/components/composite/SearchableSelect";
import BadgeSelect from "../src/components/base/BadgeSelect";
import PaymentAccountPicker from "../src/components/composite/PaymentAccountPicker";
import VoucherPicker from "../src/components/composite/VoucherPicker";
import MentionTextarea from "../src/components/composite/MentionTextarea";
import AddAttachmentTile from "../src/components/base/AddAttachmentTile";
import ActionMenu from "../src/components/base/ActionMenu";
import ModalHeader from "../src/components/base/ModalHeader";
import Tooltip from "../src/components/base/Tooltip";
import MultiSelectGroup from "../src/components/base/MultiSelectGroup";
import ProgressBar from "../src/components/base/ProgressBar";
import SegmentedFilter from "../src/components/base/SegmentedFilter";
import { ResourcePage } from "../src/components/composite/resource/ResourcePage";
import type { ResourceRow, ResourceUiSpec } from "../src/components/composite/resource/spec";
import { confirm } from "../src/utils/confirm";
import Store from "../src/icons/store";
import List from "../src/icons/list";
import CircularCheckbox from "../src/components/base/CircularCheckbox";
import EmptyState from "../src/components/base/EmptyState";
import { Select, FilterSelect } from "../src/components/base/Select";
import IconStepper from "../src/components/base/IconStepper";
import ScrollableTabs from "../src/components/base/ScrollableTabs";
import ConfirmModal from "../src/components/composite/ConfirmModal";
import { syncRowClass } from "../src/utils/sync-row";
import Calendar from "../src/icons/calendar";
import Clock from "../src/icons/clock";
import CheckBold from "../src/icons/check-bold";
import CalendarDays from "../src/icons/calendar-days";

// Minimal test page that renders ksui components for Playwright e2e.
// Each section is a self-contained component with data-testid markers
// that the Playwright tests target.

// PaymentAccountPicker fetches its own list on mount; this harness has no
// backend, so stub the one endpoint it needs to exercise the popup (a
// real empty-state trigger stays disabled and never opens).
const realFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
      ? input.href
      : input.url;
  if (url.includes("/api/financial-accounts")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          data: [
            { id: 1, name: "Main Cash", type: "cash" },
            { id: 2, name: "BPI Checking", type: "bank" },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
  }
  if (url.includes("/api/contacts")) {
    const sampleRows: ResourceRow[] = [
      {
        id: 1,
        name: "Northstar Supply Co.",
        type: "vendor",
        email: "orders@northstar.example",
        phone: "555-0142",
        tax_id: "123-456-789-000",
        city: "Austin",
        address: "400 Congress Ave, Suite 1200, Austin, TX 78701",
        notes: "Preferred supplier for hardware orders. Net 30 payment terms.",
        is_active: true,
        updated_at: "2026-12-15T10:30:00Z",
      },
      {
        id: 2,
        name: "Harbor Logistics",
        type: "partner",
        email: "dispatch@harbor.example",
        phone: "555-0199",
        tax_id: "987-654-321-000",
        city: "Seattle",
        address: "1100 Alaskan Way, Seattle, WA 98101",
        notes: "Cold-chain freight carrier.",
        is_active: false,
        updated_at: "2026-11-02T08:15:00Z",
      },
    ];
    const match = url.match(/\/api\/contacts\/(\d+)/);
    if (match) {
      const id = Number(match[1]);
      const found = sampleRows.find((r) => r.id === id) ?? sampleRows[0];
      return Promise.resolve(
        new Response(JSON.stringify(found), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ data: sampleRows, total: sampleRows.length }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
  }
  return realFetch(input, init);
};

type Row = { id: number; name: string; amount: number };

const COLUMNS: DataTableColumn<Row>[] = [
  { data: "name" },
  { data: "amount", orderable: true },
];

const DATA: Row[] = [
  { id: 1, name: "Alpha", amount: 100 },
  { id: 2, name: "Beta", amount: 200 },
  { id: 3, name: "Gamma", amount: 300 },
];

function ModalSection() {
  const [open, setOpen] = createSignal(false);
  const [structuredOpen, setStructuredOpen] = createSignal(false);
  const [infoOpen, setInfoOpen] = createSignal(false);
  const [outerOpen, setOuterOpen] = createSignal(false);
  const [innerOpen, setInnerOpen] = createSignal(false);
  return (
    <section data-testid="modal-section">
      <h2>Modal</h2>
      <button data-testid="modal-open" onClick={() => setOpen(true)}>
        Open Modal
      </button>
      <button data-testid="structured-modal-open" onClick={() => setStructuredOpen(true)}>
        Open Structured Modal
      </button>
      <button data-testid="info-tooltip-modal-open" onClick={() => setInfoOpen(true)}>
        Open Info Tooltip Modal
      </button>
      <button data-testid="nested-modal-open" onClick={() => setOuterOpen(true)}>
        Open Nested Modal
      </button>
      {open() && (
        <Modal onClose={() => setOpen(false)}>
          <div data-testid="modal-content">
            <p>Modal body</p>
            <button data-testid="modal-close" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </Modal>
      )}
      {structuredOpen() && (
        <Modal onClose={() => setStructuredOpen(false)} ariaLabel="Structured dialog" size="sm">
          <ModalHeader title="Structured dialog" onClose={() => setStructuredOpen(false)} />
          <ModalBody data-testid="structured-modal-body">
            {Array.from({ length: 40 }, (_, i) => (
              <p style={{ margin: "0 0 12px" }}>Line {i + 1} of long scrollable modal content</p>
            ))}
          </ModalBody>
          <ModalFooter data-testid="structured-modal-footer">
            <button type="button" onClick={() => setStructuredOpen(false)}>Cancel</button>
            <button type="button" onClick={() => setStructuredOpen(false)}>Confirm</button>
          </ModalFooter>
        </Modal>
      )}
      {infoOpen() && (
        <Modal onClose={() => setInfoOpen(false)} ariaLabel="Summary dialog" size="md">
          <ModalHeader
            title={() => (
              <span style={{ display: "inline-flex", "align-items": "center", gap: "8px" }}>
                <span>Summary</span>
                <Tooltip content="Export includes selected filters only." placement="bottom" align="start" wrap>
                  <button
                    type="button"
                    data-testid="info-tooltip-btn"
                    aria-label="More information"
                    style={{
                      width: "20px",
                      height: "20px",
                      "border-radius": "4px",
                      border: "1px solid var(--ks-border-strong,#3f3f46)",
                      background: "var(--ks-surface-raised,#1a1a1a)",
                      color: "var(--ks-fg,#ffffff)",
                      "font-family": "serif",
                      "font-style": "italic",
                      "font-size": "11px",
                      "line-height": "1",
                    }}
                  >
                    i
                  </button>
                </Tooltip>
              </span>
            )}
            onClose={() => setInfoOpen(false)}
          />
          <ModalBody>
            <p style={{ margin: "0 0 8px" }}>No form inputs in this summary modal.</p>
            <p style={{ margin: 0, color: "var(--ks-fg-muted,#a1a1aa)" }}>
              The header info tooltip stays hidden until hovered or reached via keyboard Tab.
            </p>
          </ModalBody>
          <ModalFooter>
            <button type="button" onClick={() => setInfoOpen(false)}>Close</button>
          </ModalFooter>
        </Modal>
      )}
      {outerOpen() && (
        <Modal onClose={() => setOuterOpen(false)} ariaLabel="Outer dialog" size="md">
          <ModalHeader title="Outer dialog" onClose={() => setOuterOpen(false)} />
          <ModalBody>
            <button type="button" data-testid="nested-inner-open" onClick={() => setInnerOpen(true)}>
              Open Inner
            </button>
          </ModalBody>
        </Modal>
      )}
      {innerOpen() && (
        <Modal onClose={() => setInnerOpen(false)} ariaLabel="Inner dialog" size="sm">
          <ModalHeader title="Inner dialog" onClose={() => setInnerOpen(false)} />
          <ModalBody>
            <p data-testid="nested-inner-content">Inner content</p>
          </ModalBody>
        </Modal>
      )}
    </section>
  );
}

function DatePickerSection() {
  const [date, setDate] = createSignal<string | null>(null);
  return (
    <section data-testid="datepicker-section">
      <h2>DatePicker</h2>
      <DatePicker value={date()} onChange={setDate} />
      <p data-testid="datepicker-value">{date() ?? "none"}</p>
    </section>
  );
}

function DataTableSection() {
  const [clickedRow, setClickedRow] = createSignal<string>("none");
  const expandableColumns: DataTableColumn<{ id: number; description: string; note: string }>[] = [
    {
      data: "description",
      title: "Description",
      render: (val, _type, row) => (
        <ExpandableCell
          text={String(val ?? "")}
          secondary={() => <span>{row.note}</span>}
          testId={`expandable-row-${row.id}`}
        />
      ),
    },
    { data: "note", title: "Note", expandable: true },
  ];
  const expandableRows = [
    {
      id: 1,
      description:
        "Monthly maintenance and recurring service invoice covering scheduled inspection across all floors and rooftop units",
      note: "Approved after verifying vendor delivery slip and updated schedule for next quarter.",
    },
    { id: 2, description: "Short entry", note: "Brief" },
  ];
  return (
    <section data-testid="datatable-section">
      <h2>DataTable</h2>
      <DataTable columns={COLUMNS} data={DATA} />
      <div data-testid="expandable-table-wrap" style={{ "max-width": "520px", "margin-top": "16px" }}>
        <DataTable
          columns={expandableColumns}
          data={expandableRows}
          searching={false}
          paging={false}
          onRowClick={(row) => setClickedRow(String(row.id))}
        />
        <p data-testid="expandable-row-click">{clickedRow()}</p>
      </div>
    </section>
  );
}

function ComboBoxSection() {
  const [selected, setSelected] = createSignal<{
    id: number;
    name: string;
  } | null>(null);
  const [multi, setMulti] = createSignal<{ id: number; name: string }[]>([]);
  const [modalOpen, setModalOpen] = createSignal(false);
  const [modalSelected, setModalSelected] = createSignal<{
    id: number;
    name: string;
  } | null>(null);

  const searchClients = async (q: string) => {
    const all = [
      { id: 1, name: "Client A" },
      { id: 2, name: "Client B" },
      { id: 3, name: "Client C" },
    ];
    return q ? all.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())) : all;
  };

  return (
    <section data-testid="combobox-section">
      <h2>ComboBox</h2>
      <ComboBox
        selected={selected()}
        onChange={setSelected}
        search={searchClients}
        idOf={(c) => c.id}
        labelOf={(c) => c.name}
        icon={Store}
        noun="client"
        testIdPrefix="combo-box"
      />
      <p data-testid="combobox-selected">{selected()?.name ?? "none"}</p>
      <ComboBox
        multiple
        value={multi()}
        onChange={setMulti}
        search={searchClients}
        idOf={(c) => c.id}
        labelOf={(c) => c.name}
        icon={Store}
        noun="client"
        testIdPrefix="multi-combo-box"
      />
      <button
        type="button"
        data-testid="inmodal-combobox-open"
        onClick={() => setModalOpen(true)}
      >
        Open ComboBox Modal
      </button>
      <p data-testid="inmodal-combobox-selected">{modalSelected()?.name ?? "none"}</p>
      {modalOpen() && (
        <Modal
          onClose={() => setModalOpen(false)}
          ariaLabel="ComboBox inside modal"
        >
          <div data-testid="inmodal-combobox-body">
            <ComboBox
              selected={modalSelected()}
              onChange={setModalSelected}
              search={searchClients}
              idOf={(c) => c.id}
              labelOf={(c) => c.name}
              icon={Store}
              noun="client"
              testIdPrefix="inmodal-combo-box"
            />
          </div>
        </Modal>
      )}
    </section>
  );
}

const SEARCHABLE_OPTIONS: SearchableOption[] = [
  { value: "a", label: "Option A" },
  { value: "b", label: "Option B" },
];

function SearchableSelectSection() {
  const [value, setValue] = createSignal<string | number | null>(null);
  return (
    <section data-testid="searchableselect-section">
      <h2>SearchableSelect</h2>
      <SearchableSelect
        value={value()}
        options={SEARCHABLE_OPTIONS}
        onChange={(next) => setValue(next?.value ?? null)}
        triggerTestId="searchable-select-trigger"
      />
    </section>
  );
}

function BadgeSelectSection() {
  const [value, setValue] = createSignal("open");
  return (
    <section data-testid="badgeselect-section">
      <h2>BadgeSelect</h2>
      <BadgeSelect
        value={value()}
        options={[
          { value: "open", label: "Open" },
          { value: "closed", label: "Closed" },
        ]}
        onChange={setValue}
        testId="badge-select-trigger"
      />
    </section>
  );
}

function PaymentAccountPickerSection() {
  const [selected, setSelected] =
    createSignal<Parameters<typeof PaymentAccountPicker>[0]["selected"]>(null);
  return (
    <section data-testid="paymentaccountpicker-section">
      <h2>PaymentAccountPicker</h2>
      <PaymentAccountPicker selected={selected()} onChange={setSelected} />
    </section>
  );
}

function VoucherPickerSection() {
  const [selected, setSelected] =
    createSignal<Parameters<typeof VoucherPicker>[0]["selected"]>(null);
  return (
    <section data-testid="voucherpicker-section">
      <h2>VoucherPicker</h2>
      <VoucherPicker
        selected={selected()}
        onChange={setSelected}
        subtotal={100}
        packageIds={[]}
      />
    </section>
  );
}

function MentionTextareaSection() {
  const [value, setValue] = createSignal("");
  return (
    <section data-testid="mentiontextarea-section">
      <h2>MentionTextarea</h2>
      <MentionTextarea
        value={value()}
        setValue={setValue}
        placeholder="Type @ to mention"
      />
    </section>
  );
}

function AddAttachmentTileSection() {
  return (
    <section data-testid="addattachmenttile-section">
      <h2>AddAttachmentTile</h2>
      <AddAttachmentTile
        uploading={false}
        onPickFile={() => {}}
        onPickCamera={() => {}}
      />
    </section>
  );
}

function SharedBlockersSection() {
  const [days, setDays] = createSignal<string[]>(["mon"]);
  const [view, setView] = createSignal("list");
  const [selectedAction, setSelectedAction] = createSignal("none");
  return (
    <section data-testid="shared-blockers-section">
      <h2>Shared blockers</h2>
      <MultiSelectGroup
        ariaLabel="Repeat days"
        variant="accent"
        options={[
          { value: "mon", label: "Mon" },
          { value: "tue", label: "Tue" },
        ]}
        value={days()}
        onChange={setDays}
      />
      <ProgressBar variant="compact" progress={40} label="2 / 5 paid" />
      <SegmentedFilter
        ariaLabel="View"
        value={view()}
        onChange={setView}
        options={[
          { value: "list", label: "List", icon: List },
          { value: "calendar", label: "Calendar", icon: CalendarDays },
        ]}
      />
      <ActionMenu
        label="Row actions"
        items={[
          { id: "open", label: "Open" },
          { id: "remove", label: "Remove", danger: true },
        ]}
        onSelect={setSelectedAction}
        testId="shared-action-menu"
      />
      <output data-testid="selected-action">{selectedAction()}</output>
    </section>
  );
}

function ModalHeaderSection() {
  const [open, setOpen] = createSignal(false);
  return (
    <section data-testid="modal-header-section">
      <h2>ModalHeader</h2>
      <button data-testid="modal-header-open" onClick={() => setOpen(true)}>
        Open headed modal
      </button>
      {open() && (
        <Modal onClose={() => setOpen(false)} ariaLabel="Edit schedule">
          <ModalHeader
            title="Edit schedule"
            subtitle="Future entries only"
            onClose={() => setOpen(false)}
          />
          <p>Schedule body</p>
        </Modal>
      )}
    </section>
  );
}

// Reproduces the real bug scenario: a picker opened WHILE inside Modal's
// default variant (a native <dialog>), which promotes its own content to the
// top layer — an ordinary z-index popup can never out-paint that.
function InModalDatePickerSection() {
  const [open, setOpen] = createSignal(false);
  const [date, setDate] = createSignal<string | null>(null);
  return (
    <section data-testid="in-modal-datepicker-section">
      <h2>DatePicker inside Modal (dialog top-layer case)</h2>
      <button data-testid="in-modal-open" onClick={() => setOpen(true)}>
        Open Modal with DatePicker
      </button>
      {open() && (
        <Modal onClose={() => setOpen(false)}>
          <div data-testid="in-modal-content">
            <DatePicker value={date()} onChange={setDate} />
          </div>
        </Modal>
      )}
    </section>
  );
}

// A dialog stacked on a sheet must take Escape alone; the sheet stays open.
function SheetStackSection() {
  const [sheet, setSheet] = createSignal(false);
  const [inner, setInner] = createSignal(false);
  const [answer, setAnswer] = createSignal("none");
  return (
    <section data-testid="sheet-stack-section">
      <h2>Dialog over sheet</h2>
      <button data-testid="sheet-open" onClick={() => setSheet(true)}>
        Open sheet
      </button>
      <output data-testid="sheet-confirm-answer">{answer()}</output>
      {sheet() && (
        <Modal
          variant="sheet"
          onClose={() => setSheet(false)}
          ariaLabel="Sheet"
        >
          <div data-testid="sheet-content">
            <input data-testid="sheet-input" />
            <button
              data-testid="sheet-inner-open"
              onClick={() => setInner(true)}
            >
              Open dialog
            </button>
            <button
              data-testid="sheet-confirm-open"
              onClick={async () =>
                setAnswer(String(await confirm({ title: "Sure?" })))
              }
            >
              Ask
            </button>
            {inner() && (
              <Modal onClose={() => setInner(false)} ariaLabel="Inner">
                <div data-testid="sheet-inner-content">
                  <button>Inner action</button>
                </div>
              </Modal>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}

function BasePrimitivesSection() {
  const [ccb, setCcb] = createSignal<boolean | "indeterminate">("indeterminate");
  const [sel, setSel] = createSignal("alpha");
  const [filterSel, setFilterSel] = createSignal("active");
  const [confirmOpen, setConfirmOpen] = createSignal(false);
  const [tab, setTab] = createSignal("overview");

  return (
    <section
      data-testid="base-primitives-section"
      style={{
        display: "flex",
        "flex-direction": "column",
        gap: "1.5rem",
        padding: "1.25rem",
        background: "var(--ks-bg, #0a0a0a)",
        color: "var(--ks-fg, #ffffff)",
        "border-radius": "0.75rem",
      }}
    >
      <h2 style={{ margin: 0, "font-size": "1.125rem" }}>Base Primitives</h2>

      <div data-testid="showcase-checkboxes" style={{ display: "flex", gap: "1rem", "flex-wrap": "wrap", "align-items": "center" }}>
        <CircularCheckbox checked={false} onChange={() => {}} label="Unchecked" />
        <CircularCheckbox checked={true} onChange={() => {}} label="Checked" />
        <CircularCheckbox checked={ccb()} onChange={setCcb} label="Indeterminate" ariaLabel="Mixed state" />
      </div>

      <div data-testid="showcase-selects" style={{ display: "flex", gap: "0.75rem", "flex-wrap": "wrap", "align-items": "center" }}>
        <Select
          value={sel()}
          onChange={setSel}
          ariaLabel="Choose option"
          testId="e2e-select"
          options={[
            { value: "alpha", label: "Alpha" },
            { value: "beta", label: "Beta", description: "Secondary label" },
            { value: "gamma", label: "Gamma" },
          ]}
        />
        <FilterSelect
          value={filterSel()}
          onChange={setFilterSel}
          ariaLabel="Filter status"
          dimBackdrop
          testId="e2e-filter-select"
          options={[
            { value: "active", label: "Active" },
            { value: "paused", label: "Paused" },
            { value: "archived", label: "Archived" },
          ]}
        />
        <button type="button" data-testid="e2e-confirm-open" onClick={() => setConfirmOpen(true)}>
          Open ConfirmModal
        </button>
      </div>

      <ConfirmModal
        open={confirmOpen()}
        tone="danger"
        title="Delete record?"
        description="This action permanently removes the selected record and cannot be undone."
        confirmLabel="Delete"
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
      />

      <div data-testid="showcase-stepper" style={{ background: "var(--ks-overlay-surface, #18181b)", padding: "0.75rem 1rem", "border-radius": "0.5rem", border: "1px solid var(--ks-border, rgba(39,39,42,0.5))" }}>
        <IconStepper
          ariaLabel="Order progress"
          checkWhenCompleted
          steps={[
            { id: "created", label: "Created", detail: "Jan 1", state: "completed", icon: Calendar },
            { id: "queued", label: "Scheduled", detail: "Jan 3", state: "completed", icon: CalendarDays },
            { id: "review", label: "In Review", detail: "Pending", state: "active", icon: Clock },
            { id: "done", label: "Complete", detail: "Waiting", state: "upcoming", icon: CheckBold },
          ]}
        />
      </div>

      <div data-testid="showcase-tabs" style={{ "max-width": "100%" }}>
        <ScrollableTabs
          ariaLabel="Section tabs"
          activeKey={tab()}
          onChange={setTab}
          testId="e2e-scrollable-tabs"
          tabs={[
            { key: "overview", label: "Overview" },
            { key: "activity", label: "Activity", count: 4, badgeTone: "danger" },
            { key: "members", label: "Members", count: 12 },
            { key: "settings", label: "Settings" },
            { key: "security", label: "Security" },
            { key: "integrations", label: "Integrations" },
            { key: "webhooks", label: "Webhooks" },
          ]}
        />
      </div>

      <div data-testid="showcase-sync-rows" style={{ display: "flex", "flex-direction": "column", border: "1px solid var(--ks-border, rgba(39,39,42,0.5))", "border-radius": "0.5rem", overflow: "hidden" }}>
        {(["pending", "syncing", "failed", "conflict", "synced"] as const).map((state) => (
          <div
            class={syncRowClass(state)}
            data-sync-state={state}
            style={{
              display: "flex",
              "justify-content": "space-between",
              padding: "0.625rem 0.875rem",
              "font-size": "0.8125rem",
              "border-top": "1px solid var(--ks-border-subtle, rgba(39,39,42,0.25))",
            }}
          >
            <span>Row state: {state}</span>
            <span style={{ opacity: 0.75 }}>{state === "synced" ? "Cloud synced" : state}</span>
          </div>
        ))}
      </div>

      <div data-testid="showcase-empty" style={{ background: "var(--ks-overlay-surface, #18181b)", "border-radius": "0.5rem", border: "1px solid var(--ks-border, rgba(39,39,42,0.5))" }}>
        <EmptyState
          title="No items yet"
          description="Create your first item to see it listed here."
        />
      </div>

      <div data-testid="showcase-datatable-empty">
        <DataTable
          data={[]}
          columns={COLUMNS}
          searching
          paging
          pageLength={5}
          lengthMenu={[5, 10, 25]}
          emptyTitle="No matching rows"
          emptyDescription="Try adjusting your search or filters."
        />
      </div>
    </section>
  );
}

const CONTACT_SPEC: ResourceUiSpec = {
  basePath: "/api/contacts",
  title: "Contacts",
  permissions: {
    view: "contacts.view",
    create: "contacts.create",
    edit: ["contacts.edit"],
    delete: "contacts.delete",
    restore: "contacts.restore",
  },
  softDeleteField: "is_active",
  columns: [
    { key: "name", title: "Name", render: { type: "title" } },
    { key: "type", title: "Type", render: { type: "enum", labels: { vendor: "Vendor", partner: "Partner" } } },
    { key: "city", title: "City", render: { type: "text", muted: true } },
  ],
  fields: [
    { key: "name", label: "Display Name", type: "text", required: true, placeholder: "e.g. Northstar Supply", transform: "trim" },
    { key: "type", label: "Category", type: "select", options: [{ value: "vendor", label: "Vendor" }, { value: "partner", label: "Partner" }], default: "vendor" },
    { key: "email", label: "Email", type: "text", placeholder: "orders@example.com", transform: "trimOrNull" },
    { key: "phone", label: "Phone", type: "text", placeholder: "555-0100", transform: "trimOrNull" },
    { key: "tax_id", label: "Tax ID", type: "text", placeholder: "000-000-000-000", transform: "trimOrNull" },
    { key: "city", label: "City", type: "text", placeholder: "Austin", transform: "trimOrNull" },
    { key: "website", label: "Website", type: "text", placeholder: "https://example.com", transform: "trimOrNull" },
    { key: "postal", label: "Postal Code", type: "text", placeholder: "78701", transform: "trimOrNull" },
    { key: "address", label: "Address", type: "textarea", rows: 3, placeholder: "Street, city, postal code", transform: "trimOrNull" },
    { key: "notes", label: "Notes", type: "textarea", rows: 3, placeholder: "Payment terms or instructions", transform: "trimOrNull" },
  ],
  detail: [
    { label: "Category", value: { type: "enum", key: "type", labels: { vendor: "Vendor", partner: "Partner" } } },
    { label: "Email", value: { type: "field", key: "email" } },
    { label: "Phone", value: { type: "field", key: "phone" } },
    { label: "Tax ID", value: { type: "field", key: "tax_id" } },
    { label: "City", value: { type: "field", key: "city" } },
    { label: "Updated", value: { type: "datetime", key: "updated_at" } },
    { label: "Address", value: { type: "field", key: "address" } },
    { label: "Notes", value: { type: "field", key: "notes" } },
    { label: "Status", value: { type: "status", key: "is_active", active: "Active", inactive: "Archived" } },
  ],
  labels: {
    add: "Add Contact",
    createTitle: "Create Contact",
    createSubmit: "Create Contact",
    editTitle: "Edit Contact",
    editSubmit: "Save Changes",
    titleField: "name",
    searchPlaceholder: "Search contacts",
    empty: "No contacts",
    noResults: "No matching contacts",
    createErrorFallback: "Could not create contact",
    updateErrorFallback: "Could not update contact",
    networkError: "Network error",
    archiveTitle: "Archive Contact",
    archiveMessage: "Archive this contact?",
    archiveConfirm: "Archive",
  },
  testIdPrefix: "contacts",
};

function ResourcePageSection() {
  return (
    <section data-testid="resource-page-section">
      <h2>ResourcePage</h2>
      <ResourcePage
        spec={CONTACT_SPEC}
        host={{
          PageShell: (p) => (
            <div style={{ border: "1px solid var(--ks-border, rgba(63,63,70,0.6))", padding: "12px", "border-radius": "8px" }}>
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", "margin-bottom": "12px" }}>
                <h3 style={{ margin: 0 }}>{p.title}</h3>
                <div>{p.actions}</div>
              </div>
              {p.children}
            </div>
          ),
        }}
      />
    </section>
  );
}

function App() {
  return (
    <>
      <h1>ksui e2e</h1>
      <ModalSection />
      <ResourcePageSection />
      <DatePickerSection />
      <DataTableSection />
      <ComboBoxSection />
      <SearchableSelectSection />
      <BadgeSelectSection />
      <PaymentAccountPickerSection />
      <VoucherPickerSection />
      <MentionTextareaSection />
      <AddAttachmentTileSection />
      <SharedBlockersSection />
      <ModalHeaderSection />
      <InModalDatePickerSection />
      <SheetStackSection />
      <BasePrimitivesSection />
    </>
  );
}

if (new URLSearchParams(location.search).has("icons")) {
  void import("./icons").then(({ mountIconLab }) => mountIconLab());
} else {
  render(() => <App />, document.getElementById("app")!);
}
