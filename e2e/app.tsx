/* @refresh reload */
import { render } from "solid-js/web";
import { createSignal } from "solid-js";
import Modal, { ModalBody, ModalFooter } from "../src/components/base/Modal";
import DatePicker from "../src/components/base/DatePicker";
import {
  DataTable,
  type DataTableColumn,
} from "../src/components/base/DataTable";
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
import MultiSelectGroup from "../src/components/base/MultiSelectGroup";
import ProgressBar from "../src/components/base/ProgressBar";
import SegmentedFilter from "../src/components/base/SegmentedFilter";
import { confirm } from "../src/utils/confirm";
import Store from "../src/icons/store";
import List from "../src/icons/list";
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
  return (
    <section data-testid="modal-section">
      <h2>Modal</h2>
      <button data-testid="modal-open" onClick={() => setOpen(true)}>
        Open Modal
      </button>
      <button data-testid="structured-modal-open" onClick={() => setStructuredOpen(true)}>
        Open Structured Modal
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
  return (
    <section data-testid="datatable-section">
      <h2>DataTable</h2>
      <DataTable columns={COLUMNS} data={DATA} />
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

function App() {
  return (
    <>
      <h1>ksui e2e</h1>
      <ModalSection />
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
    </>
  );
}

if (new URLSearchParams(location.search).has("icons")) {
  void import("./icons").then(({ mountIconLab }) => mountIconLab());
} else {
  render(() => <App />, document.getElementById("app")!);
}
