// Source: the host's Tailwind-
// classed table). Ported into ksui as a DOMAIN-FREE base primitive: a
// server-side (fetchFn) OR client-side (data) table with debounced search,
// column sort, pagination / "Show more" load mode, a filters JSX slot, an
// optional date filter, per-row expansion, and an onRefetch handle exposing
// { refetch, resetAndRefetch }.
//
// Like Button / Modal, ksui ships no sidecar .css — every Tailwind utility the
// host used is reproduced here as a runtime <style> tag (a stable id, injected
// once per page) referenced with plain, unscoped `ksui-datatable-*` class
// names. Surface / border / accent colors read from CSS custom properties
// (`--ksui-dt-*`) with the host's dark zinc + amber values as fallbacks, so a
// consumer can retint without forking. The component depends only on solid-js +
// owned icons plus ksui's own DatePicker — the same self-contained calendar
// popover the host DataTable used for its date filter (single + range), so the
// library carries no host primitive and no native `<input type="date">`.
//
// The public type surface (DataTableRow / DataTableColumn / FetchResult /
// FetchParams / DataTableProps) mirrors the ambient host-ui type
// contract EXACTLY, so a caller written against host-ui works unchanged here.
//
// Composition note: the date filter renders ksui's own `DatePicker` (a sibling
// base component) instead of a native `<input type="date">`, mirroring how the
// host DataTable wired its DatePicker. Importing one base into another technically
// makes this a composite under CONTRIBUTING's base/composite split; it stays in
// `base/` (and is re-exported as base) to preserve its existing import path —
// the only ksui dependency is DatePicker, itself a self-contained primitive.

import {
  batch,
  createSignal,
  createMemo,
  createEffect,
  on,
  untrack,
  For,
  Show,
  type JSX,
  type ParentComponent,
} from "solid-js";
import { Portal } from "solid-js/web";
import { createPopupLayer } from "../../behaviors/popup-layer";
import Search from "../../icons/search";
import Filter from "../../icons/filter";
import ChevronLeft from "../../icons/chevron-left";
import ChevronRight from "../../icons/chevron-right";
import ChevronDown from "../../icons/chevron-down";
import ChevronUp from "../../icons/chevron-up";
import ChevronsUpDown from "../../icons/chevrons-up-down";
import DatePicker from "./DatePicker";
import EmptyState from "./EmptyState";
import ExpandableCell from "./ExpandableCell";
import { Select } from "./Select";
import { formatLoadError } from "../../utils/load-error";
import { ensureDataTableStyle } from "./datatable-styles";

// ---------------------------------------------------------------------------
// Injected CSS lives in ./datatable-styles.ts to keep this module under 1000 LOC.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Types (mirror the host UI kit's type contract exactly)
// ---------------------------------------------------------------------------

export interface DataTableRow {
  [key: string]: any;
}

export interface DataTableColumn<T extends DataTableRow> {
  /** Property key on the row object. null for computed/action columns. */
  data: (keyof T & string) | null;
  title?: string;
  render?: (
    data: T[keyof T] | null,
    type: "display",
    row: T,
    meta: { row: number; col: number; search: string },
  ) => JSX.Element | string;
  orderable?: boolean;
  className?: string;
  /** Wrap plain-text cells in ExpandableCell so truncated text expands downward via a caret. */
  expandable?: boolean;
}

/** Generic fetch result returned by fetchFn */
export interface FetchResult<T> {
  data: T[];
  total: number;
}

/** Parameters passed to fetchFn */
export interface FetchParams {
  page: number;
  limit: number;
  search: string;
  sortBy: string | null;
  sortDir: "asc" | "desc";
  /**
   * ISO date string (YYYY-MM-DD) when single-date `dateField` filtering is active.
   * Null when range mode is active (use `dateFrom` / `dateTo` instead) or no filter is set.
   */
  dateFilter: string | null;
  /** ISO start date when `dateRangeMode` is on. Null when range mode is off or unset. */
  dateFrom?: string | null;
  /** ISO end date when `dateRangeMode` is on. Null when range mode is off or unset. */
  dateTo?: string | null;
}

export interface DataTableProps<T extends DataTableRow> {
  /**
   * Generic data fetcher. Return { data, total }.
   * When provided, the table runs in server-side mode automatically.
   */
  fetchFn?: (params: FetchParams) => Promise<FetchResult<T>>;

  /** Static data (client-side mode). Ignored when fetchFn is set. */
  data?: T[];

  columns?: DataTableColumn<T>[];

  /**
   * Reactive key that triggers a refetch + page-1 reset when it changes.
   * Typical usage: `refetchKey={() => activeWorkspace()?.ws_id}`.
   */
  refetchKey?: () => unknown;

  searching?: boolean;
  ordering?: boolean;
  paging?: boolean;
  info?: boolean;

  pageLength?: number;
  lengthMenu?: number[];

  /** Search input placeholder */
  searchPlaceholder?: string;

  /**
   * Replace the paginated footer with a "Show more" button. Fetched chunks
   * accumulate into the table instead of replacing each other. When a chunk
   * comes back with fewer rows than `pageLength` (e.g. the consumer's fetchFn
   * collapses or filters rows post-fetch) and there is more data on the
   * server, the table auto-loads the next chunk up to a small cap; after
   * that the user clicks Show more to keep going. Default false: paginate
   * normally.
   */
  loadMore?: boolean;

  /** Class for the outer container */
  class?: string;

  /** Debounce delay in ms for search input (default 300) */
  debounceDelay?: number;

  /** Empty state message */
  emptyMessage?: string;

  /** No-results message (when search returns 0) */
  noResultsMessage?: string;

  /** Replaces emptyMessage with custom content, e.g. a filtered empty state with an action */
  emptyContent?: () => JSX.Element;

  /** Headline for the default EmptyState when there are no rows. */
  emptyTitle?: string;

  /** Helper text for the default EmptyState when there are no rows. */
  emptyDescription?: string;

  /** Custom SVG illustration renderer for the default EmptyState. */
  emptyIllustration?: () => JSX.Element;

  /** Optional action renderer (e.g. a Button) for the default EmptyState. */
  emptyAction?: () => JSX.Element;

  /** Content rendered inside the card above the header bar (e.g. filter buttons) */
  filters?: JSX.Element;

  /**
   * Keep `filters` visible at every width instead of collapsing them behind a
   * Filter toggle on narrow screens. Use it when `filters` already holds its
   * own trigger and active-filter pills, so they never hide in a menu.
   */
  filtersAlwaysVisible?: boolean;

  /** Column key containing date values. Enables a date input to filter by date. */
  dateField?: keyof T & string;

  /**
   * Switch the date filter to range mode. When true, the date control picks a
   * start/end pair, and `fetchFn` receives `dateFrom` / `dateTo` instead of a single
   * `dateFilter`. Requires `dateField` to be set.
   */
  dateRangeMode?: boolean;

  /**
   * Optional pre-render transform applied to the accumulated table data.
   * Runs over the fetched rows in a memo, so its output recomputes whenever
   * the underlying rows change OR the transform's reactive dependencies
   * (signals it reads) change, without re-invoking `fetchFn`.
   */
  transformRows?: (rows: T[]) => T[];

  /** Called when data is refreshed (after fetch completes) */
  onDataChange?: (data: T[]) => void;

  /**
   * Expose a refetch function to parent. The callback receives an object
   * with two members:
   *   - `refetch()` triggers a fresh fetch with the current page/state.
   *   - `resetAndRefetch()` resets pagination state (page -> 1, loadMore
   *     accumulators cleared, fetch-dedupe cache cleared) and then fetches
   *     page 1.
   */
  onRefetch?: (api: { refetch: () => void; resetAndRefetch: () => void }) => void;

  /** Called when a data row is clicked */
  onRowClick?: (row: T) => void;

  /**
   * Optional per-row expansion panel. Returns a JSX node to render inside a
   * full-width row directly under the main row, or null/undefined to skip.
   * The expansion row spans every column.
   */
  expansionContent?: (row: T) => JSX.Element | null | undefined;
}

// Mobile filter dropdown -- collapses the filter slot into a toggle menu.
const FilterDropdown: ParentComponent = (props) => {
  const [open, setOpen] = createSignal(false);
  let anchorRef: HTMLButtonElement | undefined;
  let popupRef: HTMLDivElement | undefined;
  const layer = createPopupLayer({
    open,
    onOpenChange: setOpen,
    getAnchor: () => anchorRef,
    getPopup: () => popupRef,
    minWidth: 220,
    restoreFocusOnEscape: true,
  });
  return (
    <div class="ksui-datatable-filter-toggle-wrap" data-state={layer.stateAttr()}>
      <button
        ref={anchorRef}
        type="button"
        data-state={layer.stateAttr()}
        aria-expanded={open()}
        onClick={() => setOpen(!open())}
        class="ksui-datatable-filter-toggle"
      >
        <Filter size={14} />
        Filter
      </button>
      <Show when={open()}>
        <Portal mount={layer.mount()}>
          <div
            class="ksui-datatable-filter-backdrop"
            data-testid="datatable-filter-backdrop"
            aria-hidden="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          />
          <div
            ref={(el) => {
              popupRef = el;
              layer.bindPopup(el);
            }}
            data-state={layer.stateAttr()}
            class="ksui-datatable-filter-menu"
            style={layer.style()}
          >
            {props.children}
          </div>
        </Portal>
      </Show>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DataTable<T extends DataTableRow>(props: DataTableProps<T>): JSX.Element {
  ensureDataTableStyle();

  const columns = () => props.columns || [];
  const searching = () => props.searching ?? true;
  const ordering = () => props.ordering ?? true;
  const paging = () => props.paging ?? true;
  const info = () => props.info ?? true;
  const pageLength = () => props.pageLength ?? 10;
  const lengthMenu = () => props.lengthMenu ?? [10, 25, 50, 100];
  const className = () => props.class || "";
  const debounceDelay = () => props.debounceDelay ?? 300;
  const isServerSide = () => !!props.fetchFn;
  const loadMoreMode = () => props.loadMore === true;

  // State
  const [searchTerm, setSearchTerm] = createSignal("");
  const [currentPage, setCurrentPage] = createSignal(1);
  const [itemsPerPage, setItemsPerPage] = createSignal(pageLength());
  createEffect(on(pageLength, (next) => { setItemsPerPage(next); setCurrentPage(1); }, { defer: true }));
  const [sortBy, setSortBy] = createSignal<string | null>(null);
  const [sortDir, setSortDir] = createSignal<"asc" | "desc">("desc");
  const [dateFilter, setDateFilter] = createSignal<string | null>(null);
  const [dateFrom, setDateFrom] = createSignal<string | null>(null);
  const [dateTo, setDateTo] = createSignal<string | null>(null);

  const [tableData, setTableData] = createSignal<T[]>([]);
  const [totalRecords, setTotalRecords] = createSignal(0);
  const [loading, setLoading] = createSignal(false);
  const [initialized, setInitialized] = createSignal(false);
  const [fetchError, setFetchError] = createSignal<string | null>(null);

  // ---- Server-side fetching ----

  let debounceTimer: ReturnType<typeof setTimeout>;
  let paginatedReqSeq = 0;
  // (page, epoch) tuples this DataTable has already started a fetch for in
  // loadMore mode. A second effect run with the same key skips entirely so
  // the chunk is never appended twice. Reset on every resetLoadMore() call.
  const processedFetchKeys = new Set<string>();
  const [fetchTrigger, setFetchTrigger] = createSignal(0);
  // Number of API records consumed across all chunks since the last reset.
  const [apiConsumed, setApiConsumed] = createSignal(0);
  // Auto-load attempts since the last reset, capped to keep a degenerate
  // grouping from hammering the API.
  const [autoLoadCount, setAutoLoadCount] = createSignal(0);
  // Monotonic id bumped on every reset; each fetch closes over the epoch active
  // at request time and discards itself on completion if the epoch moved on.
  const [loadEpoch, setLoadEpoch] = createSignal(0);
  // Visible-row target the auto-load chain works toward.
  const [loadTarget, setLoadTarget] = createSignal(pageLength());
  // True between a manual Show-more click and the moment its fetch returns.
  const [pendingLoadTargetBump, setPendingLoadTargetBump] = createSignal(false);
  const AUTO_LOAD_CAP = 5;

  function triggerFetch() {
    setFetchTrigger((n) => n + 1);
  }

  function resetLoadMore() {
    if (!loadMoreMode()) return;
    processedFetchKeys.clear();
    setAutoLoadCount(0);
    setApiConsumed(0);
    // Also clear totalRecords so the auto-load effect doesn't fire between this
    // reset and the next fetch's response.
    setTotalRecords(0);
    setLoadTarget(itemsPerPage());
    setPendingLoadTargetBump(false);
    setLoadEpoch((e) => e + 1);
  }

  // Expose refetch to parent.
  createEffect(() => {
    props.onRefetch?.({
      refetch: () => triggerFetch(),
      resetAndRefetch: () => {
        batch(() => {
          setCurrentPage(1);
          resetLoadMore();
          triggerFetch();
        });
      },
    });
  });

  // Watch refetchKey — when it changes, reset to page 1 and refetch.
  createEffect(
    on(
      () => props.refetchKey?.(),
      () => {
        batch(() => {
          setCurrentPage(1);
          resetLoadMore();
          triggerFetch();
        });
      },
      { defer: true },
    ),
  );

  createEffect(() => {
    const readTrigger = fetchTrigger;
    const readLoadMore = loadMoreMode;
    const readEpoch = loadEpoch;
    void readTrigger(); // track
    if (!props.fetchFn) return;

    const fn = props.fetchFn;
    const limit = itemsPerPage();
    const lm = readLoadMore();
    const page = currentPage();
    const epoch = readEpoch();
    const seq = !lm ? ++paginatedReqSeq : 0;
    const isStale = () => (lm ? epoch !== untrack(loadEpoch) : seq !== paginatedReqSeq);
    const params: FetchParams = {
      page,
      limit,
      search: searchTerm(),
      sortBy: sortBy(),
      sortDir: sortDir(),
      dateFilter: props.dateRangeMode ? null : dateFilter(),
      dateFrom: props.dateRangeMode ? dateFrom() : null,
      dateTo: props.dateRangeMode ? dateTo() : null,
    };

    if (lm) {
      const key = `${page}:${epoch}`;
      if (processedFetchKeys.has(key)) return;
      processedFetchKeys.add(key);
    }

    setFetchError(null);
    if (!untrack(initialized)) setLoading(true);
    fn(params)
      .then((result) => {
        // Drop stale out-of-order responses in both paginated and loadMore modes.
        if (isStale()) return;
        if (lm && page > 1) {
          // Append next chunk
          setTableData((prev) => [...(prev as T[]), ...(result.data as T[])] as T[]);
        } else {
          // Replace (paginated mode, or first chunk in loadMore)
          setTableData(result.data as T[]);
        }
        setTotalRecords(result.total);
        if (lm) {
          setApiConsumed((prev) => Math.min(prev + limit, result.total));
          if (page > 1 && untrack(pendingLoadTargetBump)) {
            setLoadTarget((t) => t + itemsPerPage());
            setPendingLoadTargetBump(false);
          }
        }
        setFetchError(null);
        setInitialized(true);
        props.onDataChange?.(result.data);
      })
      .catch((err) => {
        if (isStale()) return;
        console.error("[DataTable] fetch error:", err);
        const message = formatLoadError(err) || "Could not refresh data. Try again.";
        setFetchError(message);
        if (!lm) {
          // Preserve previously loaded rows on refresh failure.
          if (!untrack(initialized)) {
            setInitialized(true);
          }
          return;
        }
        if (page === 1) {
          if (!untrack(initialized)) {
            setInitialized(true);
          }
          return;
        }
        // page > 1 failure in loadMore mode: rewind so a retry can re-fetch
        // the same page.
        processedFetchKeys.delete(`${page}:${epoch}`);
        setCurrentPage((p) => (p > 1 ? p - 1 : p));
      })
      .finally(() => {
        if (!isStale()) setLoading(false);
      });
  });

  // ---- Auto-load (loadMore mode) ----
  //
  // Fires only when a freshly fetched server chunk left us short of the
  // visible-row target. Gated on `apiConsumed` (raw rows the server has handed
  // us so far) — NOT on `paginatedData().length`, the post-transform visible
  // count — so a transformRows-driven shrink in the visible list never fires a
  // network fetch. The autoLoadCount cap protects a degenerate grouping from
  // chaining to the end of the dataset.
  createEffect(
    on([apiConsumed, loading], ([, isLoading]) => {
      if (!loadMoreMode()) return;
      if (untrack(initialized) === false) return;
      if (isLoading) return;
      const visible = untrack(() => paginatedData().length);
      if (visible >= untrack(loadTarget)) return;
      if (untrack(apiConsumed) >= untrack(totalRecords)) return;
      if (untrack(autoLoadCount) >= AUTO_LOAD_CAP) return;
      batch(() => {
        setAutoLoadCount((c) => c + 1);
        setCurrentPage((p) => p + 1);
        triggerFetch();
      });
    }),
  );

  // ---- Client-side data ----

  createEffect(() => {
    if (isServerSide()) return;
    const d = props.data || [];
    setTableData(d as T[]);
    setTotalRecords(d.length);
    setInitialized(true);
  });

  // Post-fetch row transform. No-op passthrough when no transform is supplied.
  const transformedData = createMemo(() => {
    const transform = props.transformRows;
    const rows = tableData() as T[];
    return transform ? transform(rows) : rows;
  });

  // Client-side date filtering
  const dateFilteredData = createMemo(() => {
    if (isServerSide()) return transformedData();
    const field = props.dateField;
    if (!field) return transformedData();
    if (props.dateRangeMode) {
      const from = dateFrom();
      const to = dateTo();
      if (!from && !to) return transformedData();
      return transformedData().filter((row) => {
        const val = row[field];
        if (!val) return false;
        const day = String(val).slice(0, 10);
        if (from && day < from) return false;
        if (to && day > to) return false;
        return true;
      });
    }
    const df = dateFilter();
    if (!df) return transformedData();
    return transformedData().filter((row) => {
      const val = row[field];
      if (!val) return false;
      return String(val).startsWith(df);
    });
  });

  // Client-side search filtering
  const filteredData = createMemo(() => {
    if (isServerSide()) return dateFilteredData();
    if (!searching() || !searchTerm()) return dateFilteredData();
    const q = searchTerm().toLowerCase();
    return dateFilteredData().filter((row) =>
      Object.values(row).some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(q),
      ),
    );
  });

  // Client-side sorting
  const sortedData = createMemo(() => {
    if (isServerSide()) return filteredData();
    const key = sortBy();
    if (!ordering() || !key) return filteredData();
    const dir = sortDir();
    return [...filteredData()].sort((a, b) => {
      const av = a[key],
        bv = b[key];
      if (av < bv) return dir === "asc" ? -1 : 1;
      if (av > bv) return dir === "asc" ? 1 : -1;
      return 0;
    });
  });

  // Client-side pagination
  const paginatedData = createMemo(() => {
    if (isServerSide() || !paging()) return sortedData();
    const start = (currentPage() - 1) * itemsPerPage();
    return sortedData().slice(start, start + itemsPerPage());
  });

  const displayTotal = createMemo(() => (isServerSide() ? totalRecords() : sortedData().length));

  const totalPages = createMemo(() => Math.ceil(displayTotal() / itemsPerPage()) || 1);

  // ---- Handlers ----

  function handleDateFilter(date: string | null) {
    batch(() => {
      setDateFilter(date);
      setCurrentPage(1);
      resetLoadMore();
      if (isServerSide()) triggerFetch();
    });
  }

  function handleDateRangeFilter(range: { start: string | null; end: string | null }) {
    batch(() => {
      setDateFrom(range.start);
      setDateTo(range.end);
      setCurrentPage(1);
      resetLoadMore();
      if (isServerSide()) triggerFetch();
    });
  }

  function handleSearch(value: string) {
    batch(() => {
      setSearchTerm(value);
      setCurrentPage(1);
      resetLoadMore();
    });
    if (isServerSide()) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(triggerFetch, debounceDelay());
    }
  }

  function handleSort(key: string) {
    if (!ordering()) return;
    batch(() => {
      if (sortBy() === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(key);
        setSortDir("desc");
      }
      setCurrentPage(1);
      resetLoadMore();
      if (isServerSide()) triggerFetch();
    });
  }

  function handlePageChange(page: number) {
    setCurrentPage(page);
    if (isServerSide()) triggerFetch();
  }

  function handlePageSize(size: number) {
    batch(() => {
      setItemsPerPage(size);
      setCurrentPage(1);
      resetLoadMore();
      if (isServerSide()) triggerFetch();
    });
  }

  function handleShowMore() {
    if (!loadMoreMode() || loading()) return;
    if (apiConsumed() >= totalRecords()) return;
    batch(() => {
      setCurrentPage((p) => p + 1);
      setAutoLoadCount(0);
      setPendingLoadTargetBump(true);
      triggerFetch();
    });
  }

  // ---- Render helpers ----

  function renderCell(col: DataTableColumn<T>, row: T, rowIdx: number): JSX.Element | string {
    if (col.render) {
      const val = col.data ? row[col.data] : null;
      return col.render(val, "display", row, {
        row: rowIdx,
        col: columns().indexOf(col),
        search: searchTerm(),
      });
    }
    const text = String(col.data ? (row[col.data] ?? "") : "");
    if (col.expandable) {
      return <ExpandableCell text={text} />;
    }
    return text;
  }

  function getHeader(col: DataTableColumn<T>) {
    if (col.title) return col.title;
    if (col.data) return col.data.charAt(0).toUpperCase() + col.data.slice(1);
    return "";
  }

  function isSortable(col: DataTableColumn<T>) {
    return ordering() && col.orderable !== false && col.data !== null;
  }

  function pageNumbers(): (number | "...")[] {
    const tp = totalPages();
    const cp = currentPage();
    if (tp <= 7) return Array.from({ length: tp }, (_, i) => i + 1);
    const pages: (number | "...")[] = [1];
    if (cp > 3) pages.push("...");
    for (let i = Math.max(2, cp - 1); i <= Math.min(tp - 1, cp + 1); i++) pages.push(i);
    if (cp < tp - 2) pages.push("...");
    pages.push(tp);
    return pages;
  }

  // ---- JSX ----

  return (
    <div class={`ksui-datatable ${className()}`}>
      {/* Header bar: filters + date + per-page + search in one row */}
      <Show when={props.filters || searching() || paging()}>
        <div class="ksui-datatable-header">
          {/* Filters: inline on md+, dropdown on mobile */}
          <Show when={props.filters && props.filtersAlwaysVisible}>
            <div class="ksui-datatable-filters-open">{props.filters}</div>
          </Show>
          <Show when={props.filters && !props.filtersAlwaysVisible}>
            <div class="ksui-datatable-filters-inline">{props.filters}</div>
            <div class="ksui-datatable-filters-mobile">
              <FilterDropdown>{props.filters}</FilterDropdown>
            </div>
          </Show>
          <Show when={!props.filters}>
            <div class="ksui-datatable-spacer" />
          </Show>

          {/* Right side: date filter + per-page + search */}
          <div class="ksui-datatable-controls">
            <Show when={props.dateField && !props.dateRangeMode}>
              <DatePicker value={dateFilter()} onChange={handleDateFilter} />
            </Show>
            <Show when={props.dateField && props.dateRangeMode}>
              <DatePicker
                range={true}
                value={{ start: dateFrom(), end: dateTo() }}
                onChange={handleDateRangeFilter}
              />
            </Show>
            <Show when={paging() && lengthMenu().length > 1}>
              <Select
                size="sm"
                ariaLabel="Rows per page"
                value={String(itemsPerPage())}
                options={lengthMenu().map((size) => ({
                  value: String(size),
                  label: `${size} per page`,
                }))}
                onChange={(val) => handlePageSize(Number(val))}
                minWidth={132}
                dimBackdrop
                triggerClass="ksui-datatable-select"
                testId="datatable-page-size"
              />
            </Show>
            <Show when={searching()}>
              <div class="ksui-datatable-search-wrap">
                <Search size={16} class="ksui-datatable-search-icon" />
                <input
                  type="text"
                  aria-label={props.searchPlaceholder || "Search table"}
                  placeholder={props.searchPlaceholder || "Search..."}
                  value={searchTerm()}
                  onInput={(e) => handleSearch(e.currentTarget.value)}
                  class="ksui-datatable-search-input"
                />
              </div>
            </Show>
          </div>
        </div>
      </Show>

      {/* Non-blocking inline retry banner on refresh failure */}
      <Show when={fetchError()}>
        {(msg) => (
          <div
            role="alert"
            data-testid="datatable-error-banner"
            class="ksui-datatable-error-banner"
          >
            <span class="ksui-datatable-error-text">{msg()}</span>
            <button
              type="button"
              data-testid="datatable-retry-btn"
              class="ksui-datatable-retry-btn"
              onClick={() => triggerFetch()}
            >
              Retry
            </button>
          </div>
        )}
      </Show>

      {/* Table */}
      <div
        class="ksui-datatable-scroll"
        aria-busy={loading() && initialized() ? "true" : undefined}
        style={{ opacity: loading() && initialized() ? 0.65 : 1 }}
      >
        <table class="ksui-datatable-table">
          <thead class="ksui-datatable-thead">
            <tr>
              <For each={columns()}>
                {(col) => (
                  <th
                    class={`ksui-datatable-th ${isSortable(col) ? "ksui-datatable-th-sortable" : ""} ${col.className || ""}`}
                    aria-sort={
                      isSortable(col)
                        ? sortBy() === col.data
                          ? sortDir() === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                        : undefined
                    }
                    onClick={() => isSortable(col) && col.data && handleSort(col.data)}
                  >
                    <span class="ksui-datatable-th-inner">
                      {getHeader(col)}
                      <Show when={isSortable(col)}>
                        <span class="ksui-datatable-sort-icon">
                          <Show
                            when={sortBy() === col.data}
                            fallback={<ChevronsUpDown size={12} />}
                          >
                            <Show when={sortDir() === "asc"} fallback={<ChevronDown size={12} />}>
                              <ChevronUp size={12} />
                            </Show>
                          </Show>
                        </span>
                      </Show>
                    </span>
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            {/* Loading skeleton (first load only) */}
            <Show when={loading() && !initialized()}>
              <For each={Array(itemsPerPage())}>
                {() => (
                  <tr class="ksui-datatable-row">
                    <For each={columns()}>
                      {() => (
                        <td class="ksui-datatable-td">
                          <div class="ksui-datatable-skeleton" />
                        </td>
                      )}
                    </For>
                  </tr>
                )}
              </For>
            </Show>

            {/* Data rows */}
            <Show when={initialized() && paginatedData().length > 0}>
              <For each={paginatedData()}>
                {(row, rowIndex) => {
                  const expansion = () => props.expansionContent?.(row);
                  return (
                    <>
                      <tr
                        class="ksui-datatable-row"
                        classList={{ "ksui-datatable-row-clickable": !!props.onRowClick }}
                        onClick={() => props.onRowClick?.(row)}
                      >
                        <For each={columns()}>
                          {(col) => (
                            <td
                              class={`ksui-datatable-td ${col.expandable ? "ksui-datatable-td-expandable" : ""} ${col.className || ""}`}
                            >
                              {renderCell(col, row, rowIndex())}
                            </td>
                          )}
                        </For>
                      </tr>
                      <Show when={expansion()}>
                        <tr
                          // role="presentation" strips the implicit row role so
                          // callers' `getByRole('row')` queries don't double-match
                          // this wrapper AND its nested sub-rows.
                          role="presentation"
                          class="ksui-datatable-expansion-row"
                          data-testid="datatable-expansion-row"
                        >
                          <td class="ksui-datatable-expansion-td" colSpan={columns().length}>
                            {expansion()}
                          </td>
                        </tr>
                      </Show>
                    </>
                  );
                }}
              </For>
            </Show>
          </tbody>
        </table>
      </div>

      {/* Empty state — outside the horizontally scrolling table so it stays centered on narrow viewports */}
      <Show when={initialized() && !loading() && paginatedData().length === 0}>
        <div class="ksui-datatable-empty">
          <Show
            when={searchTerm()}
            fallback={
              props.emptyContent ? (
                props.emptyContent()
              ) : (
                <EmptyState
                  compact
                  title={props.emptyTitle ?? props.emptyMessage ?? "No data available."}
                  description={props.emptyDescription}
                  illustration={props.emptyIllustration}
                  action={props.emptyAction}
                />
              )
            }
          >
            <EmptyState
              compact
              title={props.noResultsMessage ?? "No results found."}
              illustration={props.emptyIllustration}
            />
          </Show>
        </div>
      </Show>

      {/* Footer: Show more (loadMore mode) */}
      <Show when={loadMoreMode() && initialized()}>
        <div data-testid="datatable-show-more-footer" class="ksui-datatable-footer">
          <Show when={info()}>
            <span class="ksui-datatable-info">
              Showing {paginatedData().length} of {displayTotal()}
            </span>
          </Show>
          <Show when={apiConsumed() < totalRecords()}>
            <button
              data-testid="datatable-show-more-btn"
              disabled={loading()}
              onClick={handleShowMore}
              class="ksui-datatable-showmore"
            >
              {loading() ? "Fetching" : "Show more"}
            </button>
          </Show>
        </div>
      </Show>

      {/* Footer: pagination */}
      <Show when={!loadMoreMode() && paging() && totalPages() > 1}>
        <div class="ksui-datatable-footer">
          <Show when={info()}>
            <span class="ksui-datatable-info">
              Page {currentPage()} of {totalPages()} ({displayTotal()} results)
            </span>
          </Show>

          <div class="ksui-datatable-pager">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage() <= 1}
              onClick={() => handlePageChange(currentPage() - 1)}
              class="ksui-datatable-pager-arrow"
            >
              <ChevronLeft size={16} />
            </button>
            <For each={pageNumbers()}>
              {(p) => (
                <Show
                  when={p !== "..."}
                  fallback={<span class="ksui-datatable-pager-ellipsis">...</span>}
                >
                  <button
                    type="button"
                    aria-label={`Page ${p}`}
                    aria-current={currentPage() === p ? "page" : undefined}
                    class={`ksui-datatable-pager-num ${currentPage() === p ? "ksui-datatable-pager-num-active" : ""}`}
                    onClick={() => handlePageChange(p as number)}
                  >
                    {p}
                  </button>
                </Show>
              )}
            </For>
            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage() >= totalPages()}
              onClick={() => handlePageChange(currentPage() + 1)}
              class="ksui-datatable-pager-arrow"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </Show>
    </div>
  );
}

export default DataTable;
