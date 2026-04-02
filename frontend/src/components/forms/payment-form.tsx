"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName, textareaClassName } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { paymentMethods } from "@/lib/constants";
import type {
  InvoiceLineItemCategory,
  PaymentMethod,
  Reservation,
  ReservationLedger,
} from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";

interface SettlementRow {
  amount: string;
  payment_method: PaymentMethod;
  reference: string;
  note: string;
}

interface AdjustmentState {
  category: InvoiceLineItemCategory;
  label: string;
  description: string;
  amount: string;
}

interface AutoAdjustmentState {
  apply_early_check_in_fee: boolean;
  apply_late_check_out_fee: boolean;
  apply_corporate_discount: boolean;
  corporate_code: string;
  promo_code: string;
  promo_discount_rate: string;
}

interface RefundState {
  payment_id: string;
  amount: string;
  payment_method: PaymentMethod;
  reason: string;
  note: string;
  reference: string;
}

function buildSettlementRow(amount: number, note = ""): SettlementRow {
  return {
    amount: amount > 0 ? amount.toFixed(2) : "",
    payment_method: "Card",
    reference: "",
    note,
  };
}

function buildInitialSettlementContext(reservation: Reservation) {
  return new Date(reservation.check_in_date) > new Date() ? "Deposit capture" : "Partial settlement";
}

function buildRefundState(ledger: ReservationLedger | null): RefundState {
  const firstPayment = ledger?.payments.find((payment) => payment.amount > 0);
  return {
    payment_id: firstPayment?.id ? String(firstPayment.id) : "",
    amount: firstPayment?.amount ? firstPayment.amount.toFixed(2) : "",
    payment_method: firstPayment?.payment_method ?? "Card",
    reason: "",
    note: "",
    reference: "",
  };
}

function transactionLabel(amount: number, note: string | null | undefined) {
  const noteText = note?.toLowerCase() ?? "";
  if (amount < 0) return "Refund";
  if (noteText.includes("deposit")) return "Deposit";
  if (noteText.includes("final")) return "Final settlement";
  if (noteText.includes("partial")) return "Partial settlement";
  return "Settlement";
}

export function PaymentForm({
  reservation,
  ledger,
  onSuccess,
}: {
  reservation: Reservation | null;
  ledger: ReservationLedger | null;
  onSuccess: () => Promise<void> | void;
}) {
  const outstandingBalance = ledger?.invoice.balance_due ?? 0;
  const positivePayments = useMemo(
    () => ledger?.payments.filter((payment) => payment.amount > 0) ?? [],
    [ledger?.payments],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [settlementContext, setSettlementContext] = useState("Partial settlement");
  const [settlementRows, setSettlementRows] = useState<SettlementRow[]>([buildSettlementRow(0)]);
  const [adjustment, setAdjustment] = useState<AdjustmentState>({
    category: "Charge",
    label: "",
    description: "",
    amount: "",
  });
  const [autoAdjustments, setAutoAdjustments] = useState<AutoAdjustmentState>({
    apply_early_check_in_fee: false,
    apply_late_check_out_fee: false,
    apply_corporate_discount: false,
    corporate_code: "",
    promo_code: "",
    promo_discount_rate: "",
  });
  const [refund, setRefund] = useState<RefundState>(buildRefundState(ledger));

  useEffect(() => {
    if (!reservation || !ledger) return;
    setSettlementContext(buildInitialSettlementContext(reservation));
    setSettlementRows([buildSettlementRow(outstandingBalance)]);
    setRefund(buildRefundState(ledger));
  }, [ledger, outstandingBalance, reservation]);

  const settlementTotal = useMemo(
    () => settlementRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    [settlementRows],
  );
  const refundableTotal = useMemo(
    () => positivePayments.reduce((sum, payment) => sum + payment.amount, 0),
    [positivePayments],
  );
  const selectedRefundPayment = useMemo(
    () => positivePayments.find((payment) => String(payment.id) === refund.payment_id) ?? null,
    [positivePayments, refund.payment_id],
  );

  async function refreshAndToast(message: string) {
    toast.success(message);
    await onSuccess();
  }

  function updateSettlementRow(index: number, field: keyof SettlementRow, value: string) {
    setSettlementRows((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, [field]: value } : row)),
    );
  }

  function removeSettlementRow(index: number) {
    setSettlementRows((current) => {
      if (current.length === 1) return [buildSettlementRow(0)];
      return current.filter((_, rowIndex) => rowIndex !== index);
    });
  }

  async function runMutation(action: () => Promise<void>) {
    setIsSubmitting(true);
    try {
      await action();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitSettlement() {
    if (!reservation) return;
    const payments = settlementRows
      .map((row) => ({
        amount: Number(row.amount),
        payment_method: row.payment_method,
        reference: row.reference || null,
        note: row.note || null,
      }))
      .filter((row) => row.amount > 0);

    if (!payments.length) {
      toast.error("Enter at least one payment amount.");
      return;
    }

    if (outstandingBalance > 0 && settlementTotal - outstandingBalance > 0.01) {
      toast.error("Settlement exceeds the current balance due.");
      return;
    }

    await runMutation(async () => {
      try {
        await apiFetch("billing/settlements", {
          method: "POST",
          body: JSON.stringify({
            reservation_id: reservation.id,
            context: settlementContext,
            payments,
          }),
        });
        setSettlementRows([buildSettlementRow(0)]);
        await refreshAndToast("Settlement recorded successfully.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to record settlement.");
      }
    });
  }

  async function submitAdjustment() {
    if (!reservation) return;
    if (!adjustment.label.trim()) {
      toast.error("Add a short label for the billing item.");
      return;
    }
    const rawAmount = Number(adjustment.amount);
    if (!rawAmount) {
      toast.error("Enter an adjustment amount.");
      return;
    }
    const signAdjustedAmount =
      adjustment.category === "Discount" || adjustment.category === "Credit"
        ? Math.abs(rawAmount) * -1
        : Math.abs(rawAmount);

    await runMutation(async () => {
      try {
        await apiFetch("billing/adjustments", {
          method: "POST",
          body: JSON.stringify({
            reservation_id: reservation.id,
            category: adjustment.category,
            label: adjustment.label,
            description: adjustment.description || null,
            quantity: 1,
            unit_amount: signAdjustedAmount,
          }),
        });
        setAdjustment({ category: "Charge", label: "", description: "", amount: "" });
        await refreshAndToast("Adjustment applied successfully.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to apply adjustment.");
      }
    });
  }

  async function submitAutoAdjustments() {
    if (!reservation) return;
    await runMutation(async () => {
      try {
        await apiFetch(`billing/reservations/${reservation.id}/auto-adjustments`, {
          method: "POST",
          body: JSON.stringify({
            ...autoAdjustments,
            promo_discount_rate: autoAdjustments.promo_discount_rate
              ? Number(autoAdjustments.promo_discount_rate)
              : null,
          }),
        });
        await refreshAndToast("Automatic pricing adjustments updated.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to update automatic adjustments.");
      }
    });
  }

  async function submitRefundRequest() {
    if (!reservation) return;
    const amount = Number(refund.amount);
    if (!amount || amount <= 0) {
      toast.error("Enter a refund amount greater than zero.");
      return;
    }
    if (!refund.reason.trim()) {
      toast.error("Add a reason so approvers understand the refund request.");
      return;
    }
    if (selectedRefundPayment && amount - selectedRefundPayment.amount > 0.01) {
      toast.error("Refund exceeds the selected payment.");
      return;
    }

    await runMutation(async () => {
      try {
        await apiFetch("billing/refund-requests", {
          method: "POST",
          body: JSON.stringify({
            reservation_id: reservation.id,
            payment_id: refund.payment_id ? Number(refund.payment_id) : null,
            amount,
            payment_method: refund.payment_method,
            reason: refund.reason,
            note: refund.note || null,
            reference: refund.reference || null,
          }),
        });
        setRefund(buildRefundState(ledger));
        await refreshAndToast("Refund request submitted for approval.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to submit refund request.");
      }
    });
  }

  if (!reservation || !ledger) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Select an invoice to open the finance workbench.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Finance workbench</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">{reservation.booking_code}</h3>
            <p className="mt-2 text-sm text-slate-500">
              {reservation.guest.full_name} - Room {reservation.room.room_number} - {reservation.room.room_type}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge value={reservation.booking_status} />
            <StatusBadge value={ledger.invoice.balance_due <= 0 ? "Paid" : ledger.invoice.amount_paid > 0 ? "Partial" : "Unpaid"} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Stay window</p>
            <p className="mt-2 text-base font-semibold text-slate-950">
              {formatDate(reservation.check_in_date, "dd MMM")} - {formatDate(reservation.check_out_date, "dd MMM")}
            </p>
            <p className="mt-1 text-xs text-slate-400">{reservation.nights} nights</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Invoice total</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{formatCurrency(ledger.invoice.total_amount)}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Collected</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{formatCurrency(ledger.invoice.amount_paid)}</p>
            <p className="mt-1 text-xs text-slate-400">{positivePayments.length} settled entries</p>
          </div>
          <div className="rounded-2xl bg-slate-950 p-4 text-white">
            <p className="text-sm text-slate-300">Balance due</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(ledger.invoice.balance_due)}</p>
            <p className="mt-1 text-xs text-slate-300">Ready for partial or final settlement</p>
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Split settlement</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Capture deposit or multi-method payment</h3>
            <p className="mt-2 text-sm text-slate-500">
              Record deposits, partial settlements, and final settlements without leaving the reservation ledger.
            </p>
          </div>
          <div className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <div className="flex items-center justify-between gap-10">
              <span>Draft total</span>
              <span className="font-semibold text-slate-950">{formatCurrency(settlementTotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-10">
              <span>Open balance</span>
              <span className="font-semibold text-slate-950">{formatCurrency(outstandingBalance)}</span>
            </div>
          </div>
        </div>

        <Field label="Context">
          <select className={inputClassName} value={settlementContext} onChange={(event) => setSettlementContext(event.target.value)}>
            {["Deposit capture", "Partial settlement", "Final settlement"].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-3">
          {settlementRows.map((row, index) => (
            <div key={`payment-${index}`} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">Payment line {index + 1}</p>
                <Button
                  variant="ghost"
                  className="h-9 px-3 text-xs"
                  disabled={settlementRows.length === 1}
                  onClick={() => removeSettlementRow(index)}
                >
                  Remove
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Amount">
                  <input
                    type="number"
                    step="0.01"
                    className={inputClassName}
                    value={row.amount}
                    onChange={(event) => updateSettlementRow(index, "amount", event.target.value)}
                  />
                </Field>
                <Field label="Method">
                  <select
                    className={inputClassName}
                    value={row.payment_method}
                    onChange={(event) => updateSettlementRow(index, "payment_method", event.target.value as PaymentMethod)}
                  >
                    {paymentMethods.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Reference">
                  <input
                    className={inputClassName}
                    value={row.reference}
                    onChange={(event) => updateSettlementRow(index, "reference", event.target.value)}
                    placeholder="POS-8271"
                  />
                </Field>
                <Field label="Note">
                  <input
                    className={inputClassName}
                    value={row.note}
                    onChange={(event) => updateSettlementRow(index, "note", event.target.value)}
                    placeholder="Front desk split settlement"
                  />
                </Field>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => setSettlementRows((current) => [...current, buildSettlementRow(0)])}
            >
              Add payment line
            </Button>
            <Button
              variant="ghost"
              onClick={() => setSettlementRows([buildSettlementRow(outstandingBalance, settlementContext)])}
            >
              Fill outstanding balance
            </Button>
          </div>
          <Button disabled={isSubmitting} onClick={() => void submitSettlement()}>
            Record settlement
          </Button>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Manual adjustment</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Add charge, fee, discount, or credit</h3>
            <p className="mt-2 text-sm text-slate-500">
              Use this for laundry, transport, service recovery, or one-off financial corrections.
            </p>
          </div>
          <div className="grid gap-4">
            <Field label="Category">
              <select
                className={inputClassName}
                value={adjustment.category}
                onChange={(event) =>
                  setAdjustment((current) => ({ ...current, category: event.target.value as InvoiceLineItemCategory }))
                }
              >
                {["Charge", "Fee", "Discount", "Credit"].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Label">
              <input
                className={inputClassName}
                value={adjustment.label}
                onChange={(event) => setAdjustment((current) => ({ ...current, label: event.target.value }))}
                placeholder="Laundry service"
              />
            </Field>
            <Field label="Amount">
              <input
                type="number"
                step="0.01"
                className={inputClassName}
                value={adjustment.amount}
                onChange={(event) => setAdjustment((current) => ({ ...current, amount: event.target.value }))}
                placeholder="45.00"
              />
            </Field>
            <Field label="Description">
              <textarea
                className={textareaClassName}
                value={adjustment.description}
                onChange={(event) => setAdjustment((current) => ({ ...current, description: event.target.value }))}
                placeholder="Explain why this billing item is being added"
              />
            </Field>
            <Button disabled={isSubmitting} onClick={() => void submitAdjustment()}>
              Apply adjustment
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Automatic fees and discounts</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Apply pricing-rule automation</h3>
            <p className="mt-2 text-sm text-slate-500">
              Use pricing rules for late checkout, early arrival, corporate discounts, and promo rates.
            </p>
          </div>
          <div className="grid gap-3">
            {[
              ["apply_early_check_in_fee", "Apply early check-in fee"],
              ["apply_late_check_out_fee", "Apply late check-out fee"],
              ["apply_corporate_discount", "Apply corporate discount"],
            ].map(([field, label]) => (
              <label
                key={field}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300"
                  checked={Boolean(autoAdjustments[field as keyof AutoAdjustmentState])}
                  onChange={(event) =>
                    setAutoAdjustments((current) => ({
                      ...current,
                      [field]: event.target.checked,
                    }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
            <Field label="Corporate code">
              <input
                className={inputClassName}
                value={autoAdjustments.corporate_code}
                onChange={(event) => setAutoAdjustments((current) => ({ ...current, corporate_code: event.target.value }))}
                placeholder="ACME-CORP"
              />
            </Field>
            <Field label="Promo code">
              <input
                className={inputClassName}
                value={autoAdjustments.promo_code}
                onChange={(event) => setAutoAdjustments((current) => ({ ...current, promo_code: event.target.value }))}
                placeholder="SPRING10"
              />
            </Field>
            <Field label="Promo discount rate">
              <input
                type="number"
                step="0.01"
                className={inputClassName}
                value={autoAdjustments.promo_discount_rate}
                onChange={(event) =>
                  setAutoAdjustments((current) => ({ ...current, promo_discount_rate: event.target.value }))
                }
                placeholder="0.10"
              />
            </Field>
            <Button disabled={isSubmitting} onClick={() => void submitAutoAdjustments()}>
              Apply automatic adjustments
            </Button>
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Refund workflow</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Send refund for approval</h3>
            <p className="mt-2 text-sm text-slate-500">
              Every refund is routed through approvals so finance and management can review the request trail.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Refundable collected total: <span className="font-semibold text-slate-950">{formatCurrency(refundableTotal)}</span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Original payment">
            <select
              className={inputClassName}
              value={refund.payment_id}
              onChange={(event) => {
                const payment = positivePayments.find((item) => String(item.id) === event.target.value);
                setRefund((current) => ({
                  ...current,
                  payment_id: event.target.value,
                  payment_method: payment?.payment_method ?? current.payment_method,
                  amount: payment?.amount ? payment.amount.toFixed(2) : current.amount,
                }));
              }}
            >
              <option value="">Select payment</option>
              {positivePayments.map((payment) => (
                <option key={payment.id} value={payment.id}>
                  {formatDate(payment.paid_at, "dd MMM")} - {formatCurrency(payment.amount)} - {payment.payment_method}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Refund amount">
            <input
              type="number"
              step="0.01"
              className={inputClassName}
              value={refund.amount}
              onChange={(event) => setRefund((current) => ({ ...current, amount: event.target.value }))}
            />
          </Field>
          <Field label="Refund method">
            <select
              className={inputClassName}
              value={refund.payment_method}
              onChange={(event) => setRefund((current) => ({ ...current, payment_method: event.target.value as PaymentMethod }))}
            >
              {paymentMethods.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Reference">
            <input
              className={inputClassName}
              value={refund.reference}
              onChange={(event) => setRefund((current) => ({ ...current, reference: event.target.value }))}
            />
          </Field>
          <Field label="Reason" className="md:col-span-2">
            <textarea
              className={textareaClassName}
              value={refund.reason}
              onChange={(event) => setRefund((current) => ({ ...current, reason: event.target.value }))}
              placeholder="Explain the service recovery or billing dispute reason"
            />
          </Field>
          <Field label="Internal note" className="md:col-span-2">
            <input
              className={inputClassName}
              value={refund.note}
              onChange={(event) => setRefund((current) => ({ ...current, note: event.target.value }))}
            />
          </Field>
        </div>
        <Button disabled={isSubmitting} onClick={() => void submitRefundRequest()}>
          Submit refund request
        </Button>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Invoice lines</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Charges, fees, discounts, and credits</h3>
          </div>
          <div className="grid gap-3">
            {ledger.line_items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{item.label}</p>
                      {item.is_automatic ? <StatusBadge value="Automatic" /> : <StatusBadge value="Manual" />}
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{item.description ?? item.category}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge value={item.category} />
                    <p className="mt-2 font-semibold text-slate-950">{formatCurrency(item.amount)}</p>
                  </div>
                </div>
              </div>
            ))}
            {ledger.line_items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                No additional invoice lines have been applied yet.
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Payment history</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Deposits, settlements, and refunds</h3>
          </div>
          <div className="grid gap-3">
            {ledger.payments.map((payment) => (
              <div key={payment.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{transactionLabel(payment.amount, payment.note)}</p>
                      <StatusBadge value={payment.amount < 0 ? "Refund" : payment.payment_method} />
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {payment.payment_method} - {formatDate(payment.paid_at, "dd MMM yyyy, HH:mm")}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{payment.note ?? "No note"}</p>
                  </div>
                  <p className="font-semibold text-slate-950">{formatCurrency(payment.amount)}</p>
                </div>
              </div>
            ))}
            {ledger.payments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                No payment activity has been recorded yet.
              </div>
            ) : null}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Activity timeline</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">Financial and front-desk actions</h3>
        </div>
        <div className="grid gap-3">
          {ledger.activity.map((item) => (
            <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-900">{item.title}</p>
                  <p className="text-sm text-slate-500">{item.detail}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.actor_name ?? "System"} - {formatDate(item.happened_at, "dd MMM yyyy, HH:mm")}
                  </p>
                </div>
                {item.amount ? <p className="font-semibold text-slate-950">{formatCurrency(item.amount)}</p> : null}
              </div>
            </div>
          ))}
          {ledger.activity.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
              Activity entries will appear here as reservations, charges, and approvals move forward.
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
