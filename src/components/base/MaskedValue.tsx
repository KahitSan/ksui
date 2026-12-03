/** Fixed length, so a hidden value never shows how long it is. */
export const MASKED_VALUE = "••••••";

/** Symbol and position follow the currency format; sign, size and decimals never do. */
export const MASKED_PHP = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" })
  .formatToParts(0)
  .filter((part) => part.type === "currency" || part.type === "integer")
  .map((part) => (part.type === "currency" ? part.value : MASKED_VALUE))
  .join(" ");

/** Stands in for a hidden value. Screen readers get a word instead of a run of bullets. */
export default function MaskedValue(props: { money?: boolean }) {
  return (
    <>
      <span aria-hidden="true">{props.money ? MASKED_PHP : MASKED_VALUE}</span>
      <span class="sr-only">hidden</span>
    </>
  );
}
