import { Show, type JSX } from "solid-js";
import type { PaymentAccountOption } from "./PaymentAccountPicker";
import FormField from "../base/FormField";
import AccountRadioPicker from "./AccountRadioPicker";
import TransferAccountsPicker from "./TransferAccountsPicker";

export type TransactionFormAccount = PaymentAccountOption & {
  balance?: number | string | null;
};

export interface TransactionAccountFieldsProps {
  category: string;
  accounts: TransactionFormAccount[];
  accountLabel: string;
  accountHint: string;
  showSecondAccount: boolean;
  secondAccountLabel?: string;
  sourceAccount: string;
  setSourceAccount: (v: string) => void;
  destAccount: string;
  setDestAccount: (v: string) => void;
  amount: string;
  transferFeeAmount: string;
  transferFeeEnabled: boolean;
  allowTransferFee: boolean;
  /** Optional replacement rendered instead of the account picker (e.g. a locked-feature prompt). */
  accountsFallback?: () => JSX.Element;
  sourceError?: string;
  sourceErrorId?: string;
  destError?: string;
  destErrorId?: string;
  onClearSourceError?: () => void;
  onClearDestError?: () => void;
  sourceRef?: (el: HTMLElement | undefined) => void;
  destRef?: (el: HTMLElement | undefined) => void;
}

/**
 * The single-account-picker vs transfer-accounts-picker branch, split out of
 * TransactionForm to keep that file under the file-size budget. `sale` writes
 * to destAccount, every other category writes to sourceAccount — that
 * category-driven single/second-account split is the only domain logic here.
 */
export default function TransactionAccountFields(props: TransactionAccountFieldsProps) {
  const activeError = () =>
    props.category === "sale" ? props.destError : props.sourceError;
  const activeErrorId = () =>
    props.category === "sale" ? props.destErrorId : props.sourceErrorId;
  const clearActiveError = () => {
    if (props.category === "sale") props.onClearDestError?.();
    else props.onClearSourceError?.();
  };
  const setActiveRef = (el: HTMLElement | undefined) => {
    if (props.category === "sale") props.destRef?.(el);
    else props.sourceRef?.(el);
  };

  return (
    <Show when={!props.accountsFallback} fallback={props.accountsFallback?.()}>
      <Show
        when={props.showSecondAccount}
      fallback={
        <FormField
          label={props.accountLabel}
          hint={props.accountHint || undefined}
          error={activeError()}
          errorId={activeError() ? activeErrorId() : undefined}
        >
          <AccountRadioPicker
            accounts={props.accounts}
            ariaLabel={props.accountLabel}
            value={
              props.category === "sale" ? props.destAccount : props.sourceAccount
            }
            invalid={!!activeError()}
            describedBy={activeError() ? activeErrorId() : undefined}
            onClearError={clearActiveError}
            controlRef={setActiveRef}
            onChange={(v) => {
              if (props.category === "sale") {
                props.setDestAccount(v);
                props.setSourceAccount("");
                props.onClearDestError?.();
              } else {
                props.setSourceAccount(v);
                props.setDestAccount("");
                props.onClearSourceError?.();
              }
            }}
          />
        </FormField>
      }
    >
      <TransferAccountsPicker
        accounts={props.accounts}
        sourceAccount={props.sourceAccount}
        setSourceAccount={props.setSourceAccount}
        destAccount={props.destAccount}
        setDestAccount={props.setDestAccount}
        sourceLabel={props.accountLabel}
        destLabel={props.secondAccountLabel!}
        amount={props.amount}
        feeAmount={props.transferFeeAmount}
        feeEnabled={props.transferFeeEnabled && props.allowTransferFee}
        sourceError={props.sourceError}
        sourceErrorId={props.sourceErrorId}
        destError={props.destError}
        destErrorId={props.destErrorId}
        onClearSourceError={props.onClearSourceError}
        onClearDestError={props.onClearDestError}
        sourceRef={props.sourceRef}
        destRef={props.destRef}
      />
      </Show>
    </Show>
  );
}
