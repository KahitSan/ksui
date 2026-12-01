/**
 * WAI-ARIA pattern checker for ksui Vitest component suites.
 * Verifies roles, accessible names, required attributes, ID references,
 * interactive nesting, keyboard navigation, and focus safety.
 */
export type AriaPattern =
  | "combobox"
  | "listbox"
  | "menu"
  | "dialog"
  | "radio-group"
  | "tabs";

export interface CheckPatternOptions {
  /** Skip keyboard driving (useful when checking a closed or static state). */
  skipKeyboard?: boolean;
}

const INTERACTIVE_SELECTOR = "button, a[href], input, select, textarea";

function hasAccessibleName(el: Element): boolean {
  const label = el.getAttribute("aria-label")?.trim();
  if (label) return true;
  const labelledBy = el.getAttribute("aria-labelledby")?.trim();
  if (labelledBy) {
    return labelledBy
      .split(/\s+/)
      .some((id) => Boolean(el.ownerDocument.getElementById(id)?.textContent?.trim()));
  }
  const id = el.getAttribute("id");
  if (id && el.ownerDocument.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim()) {
    return true;
  }
  return Boolean(el.textContent?.trim());
}

function checkNoNestedInteractive(root: ParentNode, issues: string[]) {
  const buttons = root.querySelectorAll("button, a[href]");
  for (const el of buttons) {
    const nested = el.querySelector(INTERACTIVE_SELECTOR);
    if (nested) {
      issues.push(
        `Nested interactive element <${nested.tagName.toLowerCase()}> inside <${el.tagName.toLowerCase()}>`,
      );
    }
  }
}

function checkIdRef(
  doc: Document,
  el: Element,
  attr: string,
  required: boolean,
  issues: string[],
): Element | null {
  const raw = el.getAttribute(attr)?.trim();
  if (!raw) {
    if (required) issues.push(`${el.tagName.toLowerCase()} is missing required ${attr}`);
    return null;
  }
  const target = doc.getElementById(raw);
  if (!target) {
    issues.push(`${attr}="${raw}" does not resolve to an element in the document`);
    return null;
  }
  return target;
}

function dispatchKey(target: Element, key: string) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

function checkFocusSafe(doc: Document, key: string, issues: string[]) {
  const active = doc.activeElement;
  if (!active || active === doc.body) {
    issues.push(`Focus fell to document.body after pressing ${key}`);
    return;
  }
  if (active.closest('[aria-hidden="true"], [inert]')) {
    issues.push(`Focus landed inside aria-hidden or inert content after pressing ${key}`);
  }
}

async function checkCombobox(
  root: Element,
  options: CheckPatternOptions,
  issues: string[],
) {
  const doc = root.ownerDocument;
  const combobox =
    root.getAttribute("role") === "combobox"
      ? root
      : root.querySelector('[role="combobox"]') ?? doc.querySelector('[role="combobox"]');
  if (!combobox) {
    issues.push('No element with role="combobox" found');
    return;
  }
  if (!hasAccessibleName(combobox)) {
    issues.push('role="combobox" has no accessible name');
  }

  const expanded = combobox.getAttribute("aria-expanded");
  if (expanded !== "true" && expanded !== "false") {
    issues.push(`role="combobox" must have aria-expanded="true"|"false" (got ${String(expanded)})`);
  }

  if (expanded === "true") {
    const listbox = checkIdRef(doc, combobox, "aria-controls", true, issues);
    if (listbox) {
      if (listbox.getAttribute("role") !== "listbox") {
        issues.push(`aria-controls target must have role="listbox"`);
      }
      const opts = [...listbox.querySelectorAll('[role="option"]')];
      if (opts.length > 0) {
        const activeId = combobox.getAttribute("aria-activedescendant");
        if (!activeId) {
          issues.push('Expanded combobox with options is missing aria-activedescendant');
        } else {
          const activeEl = checkIdRef(doc, combobox, "aria-activedescendant", true, issues);
          if (activeEl && !listbox.contains(activeEl)) {
            issues.push(`aria-activedescendant="${activeId}" is outside the controlled listbox`);
          }
        }

        if (!options.skipKeyboard && opts.length >= 2) {
          (combobox as HTMLElement).focus();
          const before = combobox.getAttribute("aria-activedescendant");
          dispatchKey(combobox, "ArrowDown");
          await flushMicrotasks();
          checkFocusSafe(doc, "ArrowDown", issues);
          const afterDown = combobox.getAttribute("aria-activedescendant");
          if (before && afterDown === before) {
            issues.push("ArrowDown did not advance aria-activedescendant across options");
          }

          dispatchKey(combobox, "End");
          await flushMicrotasks();
          checkFocusSafe(doc, "End", issues);
          const atEnd = combobox.getAttribute("aria-activedescendant");
          if (atEnd !== opts[opts.length - 1]?.id) {
            issues.push(`End did not move aria-activedescendant to the last option`);
          }

          dispatchKey(combobox, "Home");
          await flushMicrotasks();
          checkFocusSafe(doc, "Home", issues);
          const atHome = combobox.getAttribute("aria-activedescendant");
          if (atHome !== opts[0]?.id) {
            issues.push(`Home did not move aria-activedescendant to the first option`);
          }
        }
      }
    }
  }
}

async function checkListbox(
  root: Element,
  options: CheckPatternOptions,
  issues: string[],
) {
  const listbox =
    root.getAttribute("role") === "listbox" ? root : root.querySelector('[role="listbox"]');
  if (!listbox) {
    issues.push('No element with role="listbox" found');
    return;
  }
  if (!hasAccessibleName(listbox)) {
    issues.push('role="listbox" has no accessible name');
  }
  const opts = [...listbox.querySelectorAll('[role="option"]')];
  if (opts.length === 0) {
    issues.push('role="listbox" contains no role="option" elements');
    return;
  }
  for (const opt of opts) {
    if (!opt.hasAttribute("aria-selected")) {
      issues.push('role="option" is missing aria-selected');
    }
  }
  if (!options.skipKeyboard && opts.length >= 2) {
    const doc = root.ownerDocument;
    (listbox as HTMLElement).focus();
    dispatchKey(listbox, "ArrowDown");
    await flushMicrotasks();
    checkFocusSafe(doc, "ArrowDown", issues);
  }
}

async function checkMenu(root: Element, issues: string[]) {
  const menu = root.getAttribute("role") === "menu" ? root : root.querySelector('[role="menu"]');
  if (!menu) {
    issues.push('No element with role="menu" found');
    return;
  }
  const items = [...menu.querySelectorAll('[role="menuitem"]')];
  if (items.length === 0) {
    issues.push('role="menu" contains no role="menuitem" elements');
  }
}

function checkDialog(root: Element, issues: string[]) {
  const dialog =
    root.tagName === "DIALOG" || root.getAttribute("role") === "dialog"
      ? root
      : root.querySelector('dialog, [role="dialog"]');
  if (!dialog) {
    issues.push('No <dialog> or role="dialog" element found');
    return;
  }
  if (dialog.getAttribute("aria-modal") !== "true") {
    issues.push('Dialog is missing aria-modal="true"');
  }
  if (!hasAccessibleName(dialog)) {
    issues.push("Dialog has no accessible name");
  }
}

function checkRadioGroup(root: Element, issues: string[]) {
  const group =
    root.getAttribute("role") === "radiogroup"
      ? root
      : root.querySelector('[role="radiogroup"]');
  if (!group) {
    issues.push('No element with role="radiogroup" found');
    return;
  }
  if (!hasAccessibleName(group)) {
    issues.push('role="radiogroup" has no accessible name');
  }
  const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
  if (radios.length === 0) {
    issues.push('role="radiogroup" has no role="radio" items');
    return;
  }
  const tabbable = radios.filter((r) => r.tabIndex === 0 && !r.hasAttribute("disabled"));
  if (tabbable.length !== 1) {
    issues.push(`role="radiogroup" must have exactly 1 tabbable radio (found ${tabbable.length})`);
  }
}

function checkTabs(root: Element, issues: string[]) {
  const tablist =
    root.getAttribute("role") === "tablist" ? root : root.querySelector('[role="tablist"]');
  if (!tablist) {
    issues.push('No element with role="tablist" found');
    return;
  }
  if (!hasAccessibleName(tablist)) {
    issues.push('role="tablist" has no accessible name');
  }
  const tabs = [...tablist.querySelectorAll<HTMLElement>('[role="tab"]')];
  const tabbable = tabs.filter((t) => t.tabIndex === 0);
  if (tabs.length > 0 && tabbable.length !== 1) {
    issues.push(`role="tablist" must have exactly 1 tabbable tab (found ${tabbable.length})`);
  }
}

/**
 * Checks a rendered widget against its WAI-ARIA pattern and throws one error
 * listing every violation found.
 */
export async function checkPattern(
  root: Element,
  pattern: AriaPattern,
  options: CheckPatternOptions = {},
): Promise<void> {
  const issues: string[] = [];
  checkNoNestedInteractive(root, issues);

  switch (pattern) {
    case "combobox":
      await checkCombobox(root, options, issues);
      break;
    case "listbox":
      await checkListbox(root, options, issues);
      break;
    case "menu":
      await checkMenu(root, issues);
      break;
    case "dialog":
      checkDialog(root, issues);
      break;
    case "radio-group":
      checkRadioGroup(root, issues);
      break;
    case "tabs":
      checkTabs(root, issues);
      break;
  }

  if (issues.length > 0) {
    throw new Error(
      `checkPattern("${pattern}") failed with ${issues.length} issue(s):\n- ${issues.join("\n- ")}`,
    );
  }
}
