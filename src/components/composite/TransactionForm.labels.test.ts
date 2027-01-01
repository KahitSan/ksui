import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../..");

describe("TransactionForm accessible input labels", () => {
  it("pairs FormField id props with matching input id attributes across all text/number inputs", () => {
    const src = readFileSync(
      resolve(root, "src/components/composite/TransactionForm.tsx"),
      "utf8",
    );

    const pairedIds = [
      "amountId",
      "transferFeeId",
      "dateTimeId",
      "backdateReasonId",
      "descriptionId",
      "refNumberId",
      "refNumberTransferId",
      "tinId",
      "payeeAddressId",
    ];

    for (const idVar of pairedIds) {
      expect(src).toContain(`const ${idVar} = createUniqueId();`);
      expect(src).toContain(`id={${idVar}}`);
    }

    expect(src).toContain('aria-label={compact() ? "Amount" : undefined}');
    expect(src).toContain('aria-label={compact() ? "Description" : undefined}');
    expect(src).toContain('aria-label="Transaction date and time"');
  });
});
