"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type {
  NightAuditRecord,
  NightAuditSummary,
  PaginatedResponse,
  ShiftSession,
  StaffMember,
} from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";


interface NightAuditPageData {
  summary: NightAuditSummary;
  currentShift: ShiftSession | null;
  history: NightAuditRecord[];
  staff: PaginatedResponse<StaffMember>;
}

function emptySummary(): NightAuditSummary {
  return {
    business_date: new Date().toISOString(),
    arrivals_count: 0,
    departures_count: 0,
    unsettled_folios_count: 0,
    unpaid_in_house_count: 0,
    cash_total: 0,
    card_total: 0,
    online_total: 0,
    variance_amount: 0,
    unsettled_reservations: [],
    departures: [],
    arrivals: [],
  };
}

export default function NightAuditPage() {
  const { revisions } = useLiveUpdates();
  const [openingNote, setOpeningNote] = useState("");
  const [closingNote, setClosingNote] = useState("");
  const [handoverToUserId, setHandoverToUserId] = useState("");
  const [handoverNotes, setHandoverNotes] = useState("");
  const [cashCounted, setCashCounted] = useState("");
  const [cardCounted, setCardCounted] = useState("");
  const [onlineCounted, setOnlineCounted] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data, error, isLoading, refetch } = useResource<NightAuditPageData>(
    {
      summary: emptySummary(),
      currentShift: null,
      history: [],
      staff: { items: [], total: 0, page: 1, page_size: 100, sort: { by: "created_at", direction: "desc" } },
    },
    async () => {
      const [summary, currentShift, history, staff] = await Promise.all([
        apiFetch<NightAuditSummary>("night-audit/current"),
        apiFetch<ShiftSession | null>("shifts/current"),
        apiFetch<NightAuditRecord[]>("night-audit/history"),
        apiFetch<PaginatedResponse<StaffMember>>("staff?page=1&page_size=100"),
      ]);
      return { summary, currentShift, history, staff };
    },
    [revisions.night_audit, revisions.approvals],
  );

  const staffOptions = useMemo(
    () => data.staff.items.filter((member) => member.user_id != null),
    [data.staff.items],
  );

  async function runMutation(action: () => Promise<void>) {
    setSubmitting(true);
    try {
      await action();
    } finally {
      setSubmitting(false);
    }
  }

  async function openShift() {
    await runMutation(async () => {
      try {
        await apiFetch("shifts/open", {
          method: "POST",
          body: JSON.stringify({ opening_note: openingNote || null }),
        });
        setOpeningNote("");
        toast.success("Shift opened.");
        await refetch();
      } catch (mutationError) {
        toast.error(mutationError instanceof Error ? mutationError.message : "Unable to open shift.");
      }
    });
  }

  async function handoverShift() {
    if (!data.currentShift) return;
    const notes = handoverNotes
      .split("\n")
      .map((note) => note.trim())
      .filter(Boolean)
      .map((note) => ({ note }));
    if (!notes.length) {
      toast.error("Add at least one handover note.");
      return;
    }

    await runMutation(async () => {
      try {
        await apiFetch(`shifts/${data.currentShift?.id}/handover`, {
          method: "POST",
          body: JSON.stringify({
            handover_to_user_id: handoverToUserId ? Number(handoverToUserId) : null,
            closing_note: closingNote || null,
            notes,
            reconciliation_entries: [
              {
                payment_method: "Cash",
                expected_amount: data.summary.cash_total,
                counted_amount: Number(cashCounted || data.summary.cash_total),
                note: "Cash drawer close",
              },
              {
                payment_method: "Card",
                expected_amount: data.summary.card_total,
                counted_amount: Number(cardCounted || data.summary.card_total),
                note: "Card settlement reconciliation",
              },
              {
                payment_method: "Online",
                expected_amount: data.summary.online_total,
                counted_amount: Number(onlineCounted || data.summary.online_total),
                note: "Online settlement reconciliation",
              },
            ],
          }),
        });
        setClosingNote("");
        setHandoverNotes("");
        setHandoverToUserId("");
        setCashCounted("");
        setCardCounted("");
        setOnlineCounted("");
        toast.success("Shift handover submitted.");
        await refetch();
      } catch (mutationError) {
        toast.error(mutationError instanceof Error ? mutationError.message : "Unable to hand over shift.");
      }
    });
  }

  async function runNightAudit() {
    await runMutation(async () => {
      try {
        await apiFetch("night-audit/run", {
          method: "POST",
          body: JSON.stringify({
            shift_session_id: data.currentShift?.id ?? null,
          }),
        });
        toast.success("Night audit completed.");
        await refetch();
      } catch (mutationError) {
        toast.error(mutationError instanceof Error ? mutationError.message : "Unable to run night audit.");
      }
    });
  }

  if (isLoading) {
    return <LoadingCard label="Loading night audit workspace..." />;
  }

  if (error) {
    return (
      <Card>
        <p className="text-sm text-rose-600">{error}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cashier close"
        title="Night audit & shift handover"
        description="Run cashier close, save handover notes, reconcile payment channels, and capture a stable end-of-day snapshot."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Arrivals</p>
          <p className="text-3xl font-semibold text-slate-950">{data.summary.arrivals_count}</p>
        </Card>
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Departures</p>
          <p className="text-3xl font-semibold text-slate-950">{data.summary.departures_count}</p>
        </Card>
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Unsettled folios</p>
          <p className="text-3xl font-semibold text-slate-950">{data.summary.unsettled_folios_count}</p>
        </Card>
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Unpaid in-house</p>
          <p className="text-3xl font-semibold text-slate-950">{data.summary.unpaid_in_house_count}</p>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Current shift</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">
              {data.currentShift ? `Shift #${data.currentShift.id}` : "No active shift"}
            </h3>
            <p className="mt-2 text-sm text-slate-500">Business date {formatDate(data.summary.business_date)}</p>
          </div>

          {data.currentShift ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Status</p>
                  <div className="mt-2">
                    <StatusBadge value={data.currentShift.status} />
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-950 p-4 text-white">
                  <p className="text-sm text-slate-300">Variance</p>
                  <p className="mt-2 text-2xl font-semibold">{formatCurrency(data.currentShift.variance_amount)}</p>
                </div>
              </div>

              <div className="grid gap-4">
                <textarea
                  className="min-h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                  placeholder="One handover note per line"
                  value={handoverNotes}
                  onChange={(event) => setHandoverNotes(event.target.value)}
                />
                <textarea
                  className="min-h-24 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                  placeholder="Closing note"
                  value={closingNote}
                  onChange={(event) => setClosingNote(event.target.value)}
                />
                <select
                  className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                  value={handoverToUserId}
                  onChange={(event) => setHandoverToUserId(event.target.value)}
                >
                  <option value="">No handover user selected</option>
                  {staffOptions.map((member) => (
                    <option key={member.id} value={member.user_id ?? ""}>
                      {member.full_name} - {member.position}
                    </option>
                  ))}
                </select>
                <div className="grid gap-3 md:grid-cols-3">
                  <input
                    type="number"
                    step="0.01"
                    className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                    placeholder={`Cash counted (${data.summary.cash_total.toFixed(2)})`}
                    value={cashCounted}
                    onChange={(event) => setCashCounted(event.target.value)}
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                    placeholder={`Card counted (${data.summary.card_total.toFixed(2)})`}
                    value={cardCounted}
                    onChange={(event) => setCardCounted(event.target.value)}
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                    placeholder={`Online counted (${data.summary.online_total.toFixed(2)})`}
                    value={onlineCounted}
                    onChange={(event) => setOnlineCounted(event.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" disabled={submitting} onClick={() => void handoverShift()}>
                  Submit handover
                </Button>
                <Button disabled={submitting} onClick={() => void runNightAudit()}>
                  Run night audit
                </Button>
              </div>
            </>
          ) : (
            <div className="grid gap-4">
              <textarea
                className="min-h-24 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                placeholder="Opening note for this shift"
                value={openingNote}
                onChange={(event) => setOpeningNote(event.target.value)}
              />
              <Button disabled={submitting} onClick={() => void openShift()}>
                Open shift
              </Button>
            </div>
          )}
        </Card>

        <div className="grid gap-6">
          <Card className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Payment channels</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Today’s reconciliation totals</h3>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Cash</p>
                <p className="mt-2 text-2xl font-semibold text-slate-950">{formatCurrency(data.summary.cash_total)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Card</p>
                <p className="mt-2 text-2xl font-semibold text-slate-950">{formatCurrency(data.summary.card_total)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Online</p>
                <p className="mt-2 text-2xl font-semibold text-slate-950">{formatCurrency(data.summary.online_total)}</p>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Open folios</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Reservations needing attention</h3>
            </div>
            <div className="grid gap-3">
              {data.summary.unsettled_reservations.map((reservation) => (
                <div key={reservation.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900">{reservation.booking_code}</p>
                      <p className="text-sm text-slate-500">{reservation.guest_name}</p>
                    </div>
                    <p className="font-semibold text-slate-950">{formatCurrency(reservation.balance_due)}</p>
                  </div>
                </div>
              ))}
              {data.summary.unsettled_reservations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                  No unsettled folios for the current business date.
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      </div>

      <Card className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Audit history</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">Recent close-out records</h3>
        </div>
        <div className="grid gap-3">
          {data.history.map((audit) => (
            <div key={audit.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">Night audit #{audit.id}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDate(audit.business_date)} - {audit.arrivals_count} arrivals - {audit.departures_count} departures
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge value={audit.status} />
                  {audit.review_required ? <StatusBadge value="Night Audit" /> : null}
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-4">
                <div className="rounded-2xl bg-white p-3 text-sm">
                  Cash: <span className="font-semibold text-slate-900">{formatCurrency(audit.cash_total)}</span>
                </div>
                <div className="rounded-2xl bg-white p-3 text-sm">
                  Card: <span className="font-semibold text-slate-900">{formatCurrency(audit.card_total)}</span>
                </div>
                <div className="rounded-2xl bg-white p-3 text-sm">
                  Online: <span className="font-semibold text-slate-900">{formatCurrency(audit.online_total)}</span>
                </div>
                <div className="rounded-2xl bg-white p-3 text-sm">
                  Variance: <span className="font-semibold text-slate-900">{formatCurrency(audit.variance_amount)}</span>
                </div>
              </div>
            </div>
          ))}
          {data.history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
              No night-audit history exists yet.
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
