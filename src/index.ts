// @kahitsan/ksui: a standalone SolidJS UI component library.
//
// Published to the public npm registry and consumed as a normal dependency. The
// package ships its source under a `solid` export condition (see package.json),
// so the consumer's vite-plugin-solid compiles these components while solid-js
// stays EXTERNALIZED to the app's runtime so there is a single Solid instance.
// The library is self-contained: its only runtime dependency is solid-js. It
// includes original icon artwork and injects its own CSS at runtime — no host UI kit, no Tailwind, no app-provided
// primitives are required. Components that can integrate with a surrounding app
// (a permission check, the active workspace) do so through an OPTIONAL opt-in
// registry (configurePermissions / configureActiveWorkspace) and degrade
// gracefully when it is not configured.
//
// Components live under two folders by category:
//   base/      a primitive that stands on its own. It uses only solid-js and
//              owned icons (plus ksui's own utils). It does not import another
//              ksui component.
//   composite/ a component that wraps a base or composes two or more components
//              into a higher-level widget.
// See CONTRIBUTING.md for the placement rule when adding a new component.

// ---------------------------------------------------------------------------
// Base components
// ---------------------------------------------------------------------------

export { default as CameraCapture } from "./components/base/CameraCapture";

export { default as AddAttachmentTile } from "./components/base/AddAttachmentTile";

// The canonical account + attachment widget set: AccountAvatar (logo / type-icon
// glyph / initial-on-color fallback, with its initials + color + SVG helpers)
// plus the account icon / logo / tone / accounts-index helpers and the
// ExistingAttachmentTile that completes the attachment trio next to
// AddAttachmentTile + CameraCapture. Plugins import these instead of keeping
// their own local copies.
export {
  default as AccountAvatar,
  clearAccountLogoCache,
  resetAccountLogoCache,
  getInitials,
  getAvatarColor,
  buildInitialsSvg,
} from "./components/base/AccountAvatar";
export type { AvatarAccount } from "./components/base/AccountAvatar";
export { default as Avatar, type AvatarProps } from "./components/base/Avatar";

export { default as ExistingAttachmentTile } from "./components/base/ExistingAttachmentTile";
export type { ExistingAttachment } from "./components/base/ExistingAttachmentTile";

// Plugin consolidation: widgets that were duplicated across plugins
// (form fields, detail rows, tooltips, progress/legend display, image cropping)
// promoted into the single canonical package.
export { default as FormField, type FormFieldProps } from "./components/base/FormField";
export { default as DetailRow } from "./components/base/DetailRow";
export { default as Tooltip } from "./components/base/Tooltip";
export { default as ImageCropper } from "./components/base/ImageCropper";
export { default as ImageViewer } from "./components/base/ImageViewer";
export { default as ProgressBar, type ProgressBarProps, type ProgressBarVariant, type ProgressColor } from "./components/base/ProgressBar";
export { default as ChartLegend } from "./components/base/ChartLegend";
export { default as BarChart, type BarChartProps, type BarChartPoint } from "./components/base/BarChart";

// Plugin reusability backlog: atoms migrated from per-plugin copies into the
// single canonical package.
export { default as OfflinePending, type OfflinePendingProps, type PendingChange } from "./components/composite/OfflinePending";
export {
  default as LoadErrorIllustration,
  type LoadErrorIllustrationProps,
} from "./components/base/LoadErrorIllustration";
export {
  default as LoadErrorState,
  type LoadErrorStateProps,
  type LoadErrorStateVariant,
  type LoadErrorSecondaryAction,
} from "./components/composite/LoadErrorState";
export {
  default as RecordChangedBanner,
  type RecordChangedBannerProps,
  type RecordChangedState,
} from "./components/composite/RecordChangedBanner";
export { default as LockedToolField, type LockedToolFieldProps } from "./components/composite/LockedToolField";
export { default as PendingBadge } from "./components/composite/PendingBadge";
export { default as SyncStatusIcon, syncStateOf, type SyncState, type SyncStatusIconProps } from "./components/base/SyncStatusIcon";
export { createPendingChanges, pendingByRef, pendingCreates } from "./components/composite/pending-changes";
export { default as StatusPill, type StatusTone } from "./components/base/StatusPill";
export {
  default as RolePill,
  formatRoleLabel,
  type RolePillProps,
  type RolePillTone,
} from "./components/base/RolePill";
export { default as SegmentedFilter, type SegmentedFilterProps, type SegmentedFilterOption, type SegmentedFilterIcon } from "./components/base/SegmentedFilter";
export { default as MultiSelectGroup, type MultiSelectGroupProps, type MultiSelectGroupVariant, type MultiSelectOption } from "./components/base/MultiSelectGroup";
export { default as CopyButton } from "./components/base/CopyButton";
export { default as KpiCard, type KpiCardProps, type KpiTone } from "./components/base/KpiCard";
export { default as MaskedValue, MASKED_VALUE, MASKED_PHP } from "./components/base/MaskedValue";
export { default as RadioCardGroup } from "./components/base/RadioCardGroup";
export { default as FormErrorBanner } from "./components/base/FormErrorBanner";
export { default as TagPill } from "./components/base/TagPill";
export {
  default as CircularCheckbox,
  type CircularCheckboxProps,
  type CircularCheckboxState,
} from "./components/base/CircularCheckbox";
export {
  default as EmptyState,
  type EmptyStateProps,
} from "./components/base/EmptyState";
export {
  Select,
  FilterSelect,
  type SelectProps,
  type FilterSelectProps,
  type SelectOption,
} from "./components/base/Select";
export {
  default as IconStepper,
  type IconStepperProps,
  type IconStepperStep,
  type IconStepperState,
  type IconStepperIcon,
} from "./components/base/IconStepper";
export {
  default as ScrollableTabs,
  type ScrollableTabsProps,
  type ScrollableTabItem,
} from "./components/base/ScrollableTabs";
export {
  default as KeepAliveTabs,
  type KeepAliveTabsProps,
  type KeepAliveTabPanel,
} from "./components/base/KeepAliveTabs";
export { default as ConfirmModal, type ConfirmModalProps } from "./components/composite/ConfirmModal";
export { syncRowClass, type SyncRowState } from "./utils/sync-row";
export { default as BadgeSelect, type BadgeSelectProps, type BadgeSelectOption } from "./components/base/BadgeSelect";
export { default as DateTile, type DateTileProps } from "./components/base/DateTile";
export { default as Button, type ButtonProps, type ButtonIntent, type ButtonVariant } from "./components/base/Button";
export { default as ThemeToggle, type ThemeToggleProps, type ThemeToggleValue } from "./components/base/ThemeToggle";
export { default as Dropdown, type DropdownProps, type DropdownItem, type DropdownItemStatus } from "./components/base/Dropdown";
export { default as SocialLinksBar, type SocialLinksBarProps, type SocialLink, type SocialIcon, type SocialLinksShape } from "./components/base/SocialLinksBar";
export { default as StatusIndicator, type StatusIndicatorProps, type StatusIndicatorTone } from "./components/base/StatusIndicator";
export { default as SectionHeading, type SectionHeadingProps, type SectionHeadingAlign, type SectionHeadingLevel } from "./components/base/SectionHeading";
export { default as EyebrowBadge, type EyebrowBadgeProps, type EyebrowTone, type EyebrowTracking } from "./components/base/EyebrowBadge";

// Self-contained modal dialog (promoted from the former host kit). Injects its
// own CSS; no Tailwind / host-brand classes required.
export {
  default as Modal,
  ModalBody,
  ModalBodySkeleton,
  ModalFooter,
  type ModalProps,
  type ModalBodyProps,
  type ModalFooterProps,
  type ModalSize,
  type ModalTone,
} from "./components/base/Modal";
export { default as ModalHeader, type ModalHeaderProps } from "./components/base/ModalHeader";
export {
  default as ActionMenu,
  RowMenu,
  type ActionMenuProps,
  type ActionMenuItem,
  type ActionMenuIcon,
  type RowMenuProps,
  type RowMenuItem,
} from "./components/base/ActionMenu";

// Calendar date picker (ported from the host kit). Trigger button labeled with
// the selected date or "Pick date", a portaled calendar popover with prev/next
// month nav, natural-language text entry + quick options, single-date AND range
// mode (via a DateRangeValue {start,end}), and an optional time field. Injects
// its own CSS sharing the DataTable's `--ksui-dt-*` palette; no Tailwind. The
// DataTable's date filter renders this picker.
export { default as DatePicker, type DatePickerProps, type DateRangeValue } from "./components/base/DatePicker";

export {
  default as MonthCalendar,
  type MonthCalendarProps,
  type MonthCalendarDayRenderProps,
  type MonthCalendarWeekRenderProps,
  type MonthCalendarLabels,
  type MonthCalendarClasses,
} from "./components/base/MonthCalendar";
export {
  addCivilDays,
  addCivilMonths,
  buildMonthCalendarDays,
  civilWeekday,
  formatCivilDate,
  parseCivilDate,
  requireCivilDate,
  todayInTimeZone,
  type CivilDate,
  type MonthCalendarDay,
} from "./utils/month-calendar-date";

export {
  default as MultiPeriodPicker,
  type MultiPeriodPickerProps,
  type MultiPeriodGranularity,
  type MultiPeriodToken,
  type MultiPeriodTokenRenderProps,
} from "./components/composite/MultiPeriodPicker";

// Server-side / client-side data table with debounced search, column sort,
// pagination + "Show more" load mode, a filters slot, optional date filter, and
// an onRefetch handle. Ported from the host kit; injects its own CSS, no Tailwind.
// The type surface mirrors the host UI kit's type contract exactly, so a
// caller written against host-ui works unchanged here.
export {
  default as DataTable,
  type DataTableProps,
  type DataTableColumn,
  type DataTableRow,
  type FetchParams,
  type FetchResult,
} from "./components/base/DataTable";
export {
  default as ExpandableCell,
  type ExpandableCellProps,
} from "./components/base/ExpandableCell";

// ---------------------------------------------------------------------------
// Composite components
// ---------------------------------------------------------------------------

// PaymentAccountPicker composes AccountAvatar inside a searchable dropdown.
export { default as PaymentAccountPicker } from "./components/composite/PaymentAccountPicker";
export type { PaymentAccountOption } from "./components/composite/PaymentAccountPicker";

// AccountRadioPicker: a static grid/radiogroup of account buttons fed by an
// already-fetched accounts prop (vs. PaymentAccountPicker's self-fetching
// dropdown) -- the payment-source picker used inside TransactionForm.
export { default as AccountRadioPicker } from "./components/composite/AccountRadioPicker";
export type { AccountRadioPickerProps } from "./components/composite/AccountRadioPicker";

// TransactionForm: the full transaction create/edit form (category picker,
// SalesBodyEditor, amount/date/payee/attachments, advanced tax/EWT/sharing
// fields). `simpleMode` hides the Type picker + advanced toggle for a caller
// that locks `category` to one value. Lifted verbatim from kplugin_finance so
// any plugin recording a transaction against the shared /api/transactions
// endpoint can reuse the same form instead of forking it.
export { default as TransactionForm } from "./components/composite/TransactionForm";
export type {
  TransactionFormProps,
  TransactionFormField,
  TransactionAccount,
  TransactionOrgMember,
  TransactionShareableRole,
  TransactionAttachment,
} from "./components/composite/TransactionForm";
export {
  default as FormAdvancedSection,
  computeTaxBreakdown,
  EWT_QUICK_RATES,
} from "./components/composite/FormAdvancedSection";
export type {
  FormAdvancedSectionProps,
  TaxBreakdown,
  TaxSnapshot,
} from "./components/composite/FormAdvancedSection";
export { default as SalesBodyEditor } from "./components/composite/SalesBodyEditor";
export type { SalesLine, SalesBodyEditorProps } from "./components/composite/SalesBodyEditor";
export { default as TransferFeeChip } from "./components/composite/TransferFeeChip";
export type { TransferFeeChipProps } from "./components/composite/TransferFeeChip";
export { default as TransferAccountsPicker } from "./components/composite/TransferAccountsPicker";
export type { TransferAccountsPickerProps } from "./components/composite/TransferAccountsPicker";

// LiveTimer wraps ProgressBar with timer state and elapsed-time display.
export { default as LiveTimer, type LiveTimerProps } from "./components/composite/LiveTimer";

// Plugin reusability backlog: composites migrated from per-plugin copies.
export { default as SecretReveal, type SecretRevealProps } from "./components/composite/SecretReveal";
export { default as FormActions, type FormActionsProps } from "./components/composite/FormActions";

// Higher-level widgets: the search-and-create pickers and the mention-aware
// editor that the team treats as composites.
export { default as MentionTextarea } from "./components/composite/MentionTextarea";
export type { MentionTextareaProps } from "./components/composite/MentionTextarea";

export { default as MarkdownNotes } from "./components/composite/MarkdownNotes";
export type { MarkdownNotesProps } from "./components/composite/MarkdownNotes";

// The generic searchable-combobox engine — the ONE picker the library ships.
// Build a payee / client / anything picker by supplying search + onCreate +
// idOf/labelOf/secondaryOf/icon/noun. (The former ClientPicker / PayeePicker
// presets were removed; consumers wire the endpoint themselves.)
export { default as ComboBox } from "./components/composite/ComboBox";
export type {
  ComboBoxProps,
  ComboBoxSingleProps,
  ComboBoxMultiProps,
} from "./components/composite/ComboBox";
export {
  default as SearchableSelect,
  type SearchableSelectProps,
  type SearchableOption,
} from "./components/composite/SearchableSelect";

// Shared domain option shapes for the common pickers, decoupled from any
// component (still imported across transactions / counter / payees).
export type { ClientOption, PayeeOption, PayeeKind } from "./components/composite/picker-types";
export { isValidTin, normalizeTin } from "./components/composite/payee-tin";

export { default as VoucherPicker, calculateDiscount } from "./components/composite/VoucherPicker";
export type { VoucherOption } from "./components/composite/VoucherPicker";

export { default as NotFound, type NotFoundProps } from "./components/composite/NotFound";

// Config-driven CRUD page: a list/create/view/edit/archive page over a REST
// resource, described by one declarative ResourceUiSpec and rendered through
// ResourcePage (DataTable + Modal + FormField). Everything app-specific — the
// page-shell layout, a permission check, per-request init, a refetch trigger and
// any extra header actions — is injected via the `host` prop, so the component
// carries no app, transport or auth assumptions of its own.
export { ResourcePage } from "./components/composite/resource/ResourcePage";
export type {
  ResourcePageProps,
  ResourcePageHost,
} from "./components/composite/resource/ResourcePage";
export * from "./components/composite/resource/spec";

// Builder layer over ResourceUiSpec: defineRoute/defineForm compose a frozen
// RouteSpec/FormSpec out of small helpers (col, Cell.*, table, action, field.*,
// setting.*), and routeToResourceSpec lowers it to the exact ResourceUiSpec a
// hand-authored spec would produce — ResourcePage stays the one render engine.
export * from "./components/composite/resource/route-spec";
export * from "./components/composite/resource/form-spec";
export { routeToResourceSpec } from "./components/composite/resource/route-adapter";

// U6 — declarative file/media field for the spec-driven form runtime. Value is an
// opaque asset handle; host injects onUpload + presignUrl (storage-agnostic).
export { default as FileField, type FileFieldProps, type AssetHandle, type FileFieldStatus } from "./components/composite/FileField";

// U7 — client renderer for a server-driven flow node graph. Host injects `advance`;
// the client only renders UI-effect nodes and POSTs each step (authority is server-side).
export { default as FlowRunner, type FlowRunnerProps } from "./components/composite/FlowRunner";

// U8 — schema-bound custom renderer: looks up an id in the in-process registry and
// renders it with validated props, falling back safely on miss/mismatch.
export { default as CustomRenderer, type CustomRendererProps } from "./components/composite/CustomRenderer";

// FlowGraph — read-only renderer for a declarative directed graph (the static
// companion to FlowRunner). Domain-free: host supplies typed nodes/edges; used
// for plugin-connection and role→permission visualizations.
export { default as FlowGraph, type FlowGraphProps } from "./components/composite/FlowGraph";

// ---------------------------------------------------------------------------
// Utils (not components)
// ---------------------------------------------------------------------------

export {
  getAccountIcon,
  getAccountTone,
  ACCOUNT_ICON_SLUGS,
  ACCOUNT_ICON_LABELS,
} from "./utils/account-icons";
export type { IconComponent, AccountIconSlug } from "./utils/account-icons";

export { buildLogoSrc } from "./utils/account-logo-url";

export { attachmentUrl, isResolvableAttachment } from "./utils/attachments";

export { createObjectUrlResource } from "./utils/object-url-resource";
export type { ObjectUrlOptions } from "./utils/object-url-resource";
export {
  createPendingFile,
  revokePendingFile,
  uploadPendingFiles,
  uploadPendingFilesDetailed,
} from "./utils/pending-file";
export type {
  PendingFile,
  UploadFileFailure,
  UploadPendingFilesOptions,
} from "./utils/pending-file";

export { useAccountsIndex, resolveAccount, resolveAccountName } from "./utils/accounts-index";

export { INPUT_CLASS } from "./utils/INPUT_CLASS";

// Plugin reusability backlog: formatting helpers migrated from per-plugin copies.
export { formatPHP } from "./utils/formatPHP";
export { formatShortDate } from "./utils/formatShortDate";
export { formatFullDate } from "./utils/formatFullDate";
export {
  parseDateInput,
  normalizeDate,
  formatDateDisplay,
  formatDateEditable,
  formatTimeDisplay,
} from "./utils/parse-date";
export type { ParsedDate } from "./utils/parse-date";

// Self-contained helpers promoted from the former host kit so the library has no
// the host UI kit dependency.
export {
  highlightMatch,
  highlightSearchTokens,
  findSearchTokenRanges,
  HighlightedText,
  matchesQuery,
  matchesAny,
  type SearchTokenRange,
} from "./utils/highlight";
export {
  normalizeSearchText,
  tokenizeSearchQuery,
  matchesAllSearchTokens,
} from "./utils/search";
export { confirm, type ConfirmOptions } from "./utils/confirm";
export { useFocusTrap, autoFocusOnMount, lockPullToRefresh, unlockPullToRefresh } from "./utils/dom";

// U7 — flow node model (pure): the discriminated union of client-renderable
// UI-effect nodes + the host-injected `advance` resolver type + pure step helpers.
export {
  isTerminal,
  collectsInput,
  formNodeInput,
  missingRequired,
} from "./utils/flow";
export type {
  FlowNode,
  FlowFormNode,
  FlowDisplayNode,
  FlowChoiceNode,
  FlowMessageNode,
  FlowTerminalNode,
  FlowFormField,
  FlowChoiceOption,
  FlowAdvance,
  FlowState,
  FlowInput,
} from "./utils/flow";

// Flow-spec (pure): the node-based PROGRAM model — defineFlow + node/edge
// builders producing a serializable FlowDefinition (the source of truth an
// author writes in code), plus flowToGraph which lowers it to the graph the
// FlowGraph canvas draws. This is the "authored in SDK code → parsed to a
// diagram" seam.
export { defineFlow, node, edge, flowToGraph } from "./utils/flow-spec";
export { buildFlow, FlowSteps } from "./utils/flow-builder";
export type { FlowDefinition, FlowNodeDef, FlowNodeKind, FlowPort } from "./utils/flow-spec";

// FlowGraph model (pure): the node/edge types + the dependency-free layout the
// renderer uses. Exported so hosts can type their graph data and, if needed,
// pre-compute layout off the DOM.
export { layoutGraph, DEFAULT_METRICS } from "./utils/graph";
export type {
  GraphNode,
  GraphEdge,
  GraphLayout,
  GraphAccent,
  GraphMetrics,
  PositionedNode,
  GraphLayoutResult,
} from "./utils/graph";

// U8 — in-process, build-time custom renderer registry (no eval/remote code) and
// its consumes-schema validator. Hosts register renderers at startup.
export {
  registerRenderer,
  getRenderer,
  hasRenderer,
  unregisterRenderer,
  clearRenderers,
  validateConsumes,
} from "./utils/renderers";
export type {
  RendererDefinition,
  RendererProps,
  ConsumesSchema,
  ConsumeKind,
  ValidationResult,
} from "./utils/renderers";

// Optional host integrations. Components degrade gracefully when these are not
// configured; a host app opts in once at startup.
export {
  configurePermissions,
  configureActiveWorkspace,
  canAccess,
  getActiveWorkspaceId,
} from "./utils/integration";

export {
  formatLoadError,
  isRetryableLoadError,
  extractHttpStatus,
  classifyLoadErrorScenario,
  getLoadErrorCopy,
  LOAD_ERROR_COPY,
  type LoadErrorScenario,
  type LoadErrorCopy,
} from "./utils/load-error";
export {
  createRetryableLoad,
  RETRY_BACKOFF_MS,
  type CreateRetryableLoadOptions,
  type RetryableLoadState,
} from "./utils/retryable-load";
export {
  createSafeQuery,
  type SafeQueryStatus,
  type SafeQueryContext,
  type CreateSafeQueryOptions,
  type SafeQueryResult,
} from "./utils/safe-query";
export {
  useLiveEvents,
  useLiveResource,
  DEFAULT_LIVE_EVENTS_URL,
  DEFAULT_LIVE_DEBOUNCE_MS,
  type LiveEvent,
  type LiveEventsHandle,
  type LiveReloadReason,
  type UseLiveEventsOptions,
  type UseLiveResourceOptions,
} from "./utils/live-events";
