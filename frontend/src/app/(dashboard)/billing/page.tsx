"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { PaymentForm } from "@/components/forms/payment-form";
import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Invoice, PaginatedResponse, Reservation, ReservationLedger } from "@/lib/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";


interface BillingPageData {
  invoices: Invoice[];
  reservations: PaginatedResponse<Reservation>;
}


export default function BillingPage() {
  const { revisions } = useLiveUpdates();
  const [selectedReservationId, setSelectedReservationId] = useState<number | null>(null);
  const { data, error, isLoading, refetch } = useResource<BillingPageData>(
    {
      invoices: [],
      reservations: { items: [], total: 0, page: 1, page_size: 100, sort: { by: "created_at", direction: "desc" } },
    },
    async () => {
      const [invoices, reservations] = await Promise.all([
        apiFetch<Invoice[]>("billing/invoices"),
        apiFetch<PaginatedResponse<Reservation>>("reservations?page=1&page_size=100"),
      ]);
      return { invoices, reservations };
    },
    [revisions.billing, revisions.approvals],
  );

  const activeReservationId = useMemo(() => {
    if (selectedReservationId && data.reservations.items.some((reservation) => reservation.id === selectedReservationId)) {
      return selectedReservationId;
    }
    return data.invoices[0]?.reservation_id ?? data.reservations.items[0]?.id ?? null;
  }, [data.invoices, data.reservations.items, selectedReservationId]);

  const selectedReservation = useMemo(
    () => data.reservations.items.find((reservation) => reservation.id === activeReservationId) ?? null,
    [activeReservationId, data.reservations.items],
  );

  const {
    data: ledger,
    error: ledgerError,
    isLoading: ledgerLoading,
    refetch: refetchLedger,
  } = useResource<ReservationLedger | null>(
    null,
    () => (activeReservationId ? apiFetch<ReservationLedger>(`billing/reservations/${activeReservationId}/ledger`) : Promise.resolve(null)),
    [activeReservationId],
  );

  async function refreshAll() {
    await refetch();
    await refetchLedger();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance"
        title="Billing & payments"
        description="Run deposits, split settlements, discounts, refund requests, and invoice timeline review from one finance workbench."
      />

      {isLoading ? (
        <LoadingCard label="Loading billing data..." />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          {data.invoices.length === 0 ? (
            <EmptyState title="No invoices available" description="Invoices will appear once reservations are created." />
          ) : (
            <TableShell>
              <Table>
                <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Invoice</th>
                    <th className="px-6 py-4">Reservation</th>
                    <th className="px-6 py-4">Issued</th>
                    <th className="px-6 py-4">Paid</th>
                    <th className="px-6 py-4">Balance</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.invoices.map((invoice) => {
                    const reservation = data.reservations.items.find((item) => item.id === invoice.reservation_id);
                    const paymentStatus =
                      invoice.balance_due <= 0 ? "Paid" : invoice.amount_paid > 0 ? "Partial" : "Unpaid";
                    return (
                      <tr
                        key={invoice.id}
                        className={cn(
                          "transition hover:bg-slate-50/80",
                          activeReservationId === invoice.reservation_id ? "bg-sky-50/70" : "",
                        )}
                      >
                        <td className="px-6 py-4">
                          <button className="text-left" onClick={() => setSelectedReservationId(invoice.reservation_id)}>
                            <div className="font-semibold text-slate-950">{invoice.invoice_number}</div>
                            <div className="text-xs text-slate-400">{formatCurrency(invoice.total_amount)} total</div>
                          </button>
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          <div>{reservation?.guest.full_name}</div>
                          <div className="text-xs text-slate-400">{reservation?.booking_code}</div>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{formatDate(invoice.issued_at)}</td>
                        <td className="px-6 py-4 text-slate-950">{formatCurrency(invoice.amount_paid)}</td>
                        <td className="px-6 py-4">
                          <div className="mb-2 text-slate-950">{formatCurrency(invoice.balance_due)}</div>
                          <StatusBadge value={paymentStatus} />
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-2">
                            <Link href={`/billing/${invoice.id}`}>
                              <span className="inline-flex h-11 items-center rounded-2xl border border-slate-200 px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-50">
                                View invoice
                              </span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableShell>
          )}

          {ledgerLoading ? (
            <LoadingCard label="Loading reservation ledger..." />
          ) : ledgerError ? (
            <Card>
              <p className="text-sm text-rose-600">{ledgerError}</p>
            </Card>
          ) : (
            <PaymentForm
              key={selectedReservation?.id ?? "empty"}
              reservation={selectedReservation}
              ledger={ledger}
              onSuccess={refreshAll}
            />
          )}
        </div>
      )}
    </div>
  );
}
