import { describe, expect, it } from "vitest";
import { checkPattern } from "./check-pattern";

describe("checkPattern", () => {
  it("flags nested buttons and missing aria-activedescendant on a broken combobox", async () => {
    const div = document.createElement("div");
    const outerBtn = document.createElement("button");
    const innerBtn = document.createElement("button");
    innerBtn.textContent = "Clear";
    outerBtn.appendChild(innerBtn);
    div.appendChild(outerBtn);
    const body = document.createElement("div");
    body.innerHTML = `
      <input role="combobox" aria-label="Search" aria-expanded="true" aria-controls="lb-1" />
      <ul id="lb-1" role="listbox" aria-label="Results">
        <li id="o-0" role="option" aria-selected="false">One</li>
        <li id="o-1" role="option" aria-selected="false">Two</li>
      </ul>
    `;
    div.appendChild(body);
    document.body.appendChild(div);

    await expect(checkPattern(div, "combobox")).rejects.toThrow(
      /Nested interactive element <button> inside <button>/,
    );
    await expect(checkPattern(div, "combobox")).rejects.toThrow(
      /missing aria-activedescendant/,
    );
  });

  it("passes on a valid dialog with aria-modal and accessible name", async () => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Settings");
    document.body.appendChild(dialog);

    await expect(checkPattern(dialog, "dialog")).resolves.toBeUndefined();
  });
});
