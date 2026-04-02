"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { CommunicationPanel } from "@/components/shared/communication-panel";
import { FileAssetsPanel } from "@/components/shared/file-assets-panel";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Invoice, Reservation, ReservationLedger } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";

interface InvoiceDetail {
  invoice: Invoice | null;
  reservation: Reservation | null;
  ledger: ReservationLedger | null;
}

function paymentStatusLabel(invoice: Invoice) {
  if (invoice.balance_due <= 0) return "Paid";
  if (invoice.amount_paid > 0) return "Partial";
  return "Unpaid";
}

function paymentEntryLabel(amount: number, note: string | null | undefined) {
  const noteText = note?.toLowerCase() ?? "";
  if (amount < 0) return "Refund";
  if (noteText.includes("deposit")) return "Deposit";
  if (noteText.includes("final")) return "Final settlement";
  if (noteText.includes("partial")) return "Partial settlement";
  return "Settlement";
}

export default function InvoicePage() {
  const params = useParams<{ invoiceId: string }>();
  const { data, error, isLoading } = useResource<InvoiceDetail>(
    { invoice: null, reservation: null, ledger: null },
    async () => {
      const invoice = await apiFetch<Invoice>(`billing/invoices/${params.invoiceId}`);
      const [reservation, ledger] = await Promise.all([
        apiFetch<Reservation>(`reservations/${invoice.reservation_id}`),
        apiFetch<ReservationLedger>(`billing/reservations/${invoice.reservation_id}/ledger`),
      ]);
      return { invoice, reservation, ledger };
    },
    [params.invoiceId],
  );

  if (isLoading) {
    return <LoadingCard label="Loading invoice..." />;
  }

  if (error || !data.invoice || !data.reservation || !data.ledger) {
    return (
      <Card>
        <p className="text-sm text-rose-600">{error ?? "Invoice not found."}</p>
      </Card>
    );
  }

  const invoice = data.invoice;
  const reservation = data.reservation;
  const ledger = data.ledger;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance"
        title={`Invoice ${invoice.invoice_number}`}
        description="Printable invoice detail with line items, payment history, and the reservation activity trail."
      />

      <Card className="space-y-8 print:shadow-none">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Harbor Light Hotel</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950">{invoice.invoice_number}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge value={paymentStatusLabel(invoice)} />
              <StatusBadge value={reservation.booking_status} />
            </div>
            <p className="mt-3 text-sm text-slate-500">Issued on {formatDate(invoice.issued_at)}</p>
          </div>
          <div className="flex flex-wrap gap-3 print:hidden">
            <Link href="/billing">
              <span className="inline-flex h-11 items-center rounded-2xl border border-slate-200 px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-50">
                Back to billing
              </span>
            </Link>
            <Button onClick={() => window.print()}>Print invoice</Button>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="rounded-3xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Guest</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">{reservation.guest.full_name}</h3>
            <p className="mt-1 text-sm text-slate-500">{reservation.guest.email}</p>
            <p className="text-sm text-slate-500">{reservation.guest.phone_number}</p>
            <p className="mt-3 text-xs text-slate-400">ID: {reservation.guest.id_type} - {reservation.guest.id_number}</p>
          </div>
          <div className="rounded-3xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Reservation</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">{reservation.booking_code}</h3>
            <p className="mt-1 text-sm text-slate-500">
              Room {reservation.room.room_number} - {reservation.room.room_type}
            </p>
            <p className="text-sm text-slate-500">
              {formatDate(reservation.check_in_date)} - {formatDate(reservation.check_out_date)}
            </p>
            <p className="mt-3 text-xs text-slate-400">
              {reservation.nights} nights - {reservation.guests_count} guests
            </p>
          </div>
          <div className="rounded-3xl bg-slate-950 p-5 text-white">
            <p className="text-sm text-slate-300">Financial summary</p>
            <div className="mt-4 grid gap-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Total</span>
                <span className="font-semibold">{formatCurrency(invoice.total_amount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Paid</span>
                <span className="font-semibold">{formatCurrency(invoice.amount_paid)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-slate-300">Balance due</span>
                <span className="text-lg font-semibold">{formatCurrency(invoice.balance_due)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <Card className="space-y-4 border-none bg-slate-50 shadow-none">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Invoice breakdown</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Core stay charges</h3>
            </div>
            <div className="grid gap-3 text-sm text-slate-600">
              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
                <span>Room subtotal</span>
                <span className="font-semibold text-slate-950">{formatCurrency(invoice.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
                <span>Tax</span>
                <span className="font-semibold text-slate-950">{formatCurrency(invoice.tax_amount)}</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
                <span>Service fee</span>
                <span className="font-semibold text-slate-950">{formatCurrency(invoice.service_fee_amount)}</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
                <span>Extras and billing rules</span>
                <span className="font-semibold text-slate-950">{formatCurrency(invoice.extra_charges_amount)}</span>
              </div>
            </div>
          </Card>

          <Card className="space-y-4 border-none bg-slate-50 shadow-none">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Line items</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Operational and financial adjustments</h3>
            </div>
            <div className="grid gap-3">
              {ledger.line_items.map((item) => (
                <div key={item.id} className="rounded-2xl bg-white p-4">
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
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
                  No extra line items were applied to this reservation.
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="space-y-4 border-none bg-slate-50 shadow-none">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Payment history</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Deposits, settlements, and refunds</h3>
            </div>
            <div className="grid gap-3">
              {ledger.payments.map((payment) => (
                <div key={payment.id} className="rounded-2xl bg-white p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{paymentEntryLabel(payment.amount, payment.note)}</p>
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
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
                  No payments have been recorded on this invoice yet.
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="space-y-4 border-none bg-slate-50 shadow-none">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Reservation timeline</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Front desk and finance events</h3>
            </div>
            <div className="grid gap-3">
              {ledger.activity.map((item) => (
                <div key={item.id} className="rounded-2xl bg-white p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="mt-1 text-sm text-slate-500">{item.detail}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.actor_name ?? "System"} - {formatDate(item.happened_at, "dd MMM yyyy, HH:mm")}
                      </p>
                    </div>
                    {item.amount ? <p className="font-semibold text-slate-950">{formatCurrency(item.amount)}</p> : null}
                  </div>
                </div>
              ))}
              {ledger.activity.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
                  No activity has been logged for this reservation yet.
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <FileAssetsPanel
            ownerType="Invoice"
            ownerId={invoice.id}
            category="invoice_attachment"
            title="Invoice attachments"
            description="Attach signed receipts, invoice PDFs, or finance support files to this invoice."
            emptyMessage="No invoice attachments have been uploaded yet."
          />
          <CommunicationPanel
            resourceType="Invoice"
            resourceId={invoice.id}
            defaultTemplateKey="invoice_delivery"
            title="Deliver invoice"
            description="Preview or send the invoice email directly from the finance workspace."
          />
        </div>
      </Card>
    </div>
  );
}
