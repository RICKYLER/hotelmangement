"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useState } from "react";

import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Guest, PaginatedResponse, Reservation } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";


export default function GuestsPage() {
  const { revisions } = useLiveUpdates();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [history, setHistory] = useState<Reservation[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const deferredSearch = useDeferredValue(search);

  const { data, error, isLoading } = useResource<PaginatedResponse<Guest>>(
    {
      items: [],
      total: 0,
      page: 1,
      page_size: 10,
      sort: { by: "created_at", direction: "desc" },
    },
    () => {
      const params = new URLSearchParams();
      if (deferredSearch) params.set("search", deferredSearch);
      params.set("page", String(page));
      params.set("page_size", "10");
      return apiFetch(`guests?${params.toString()}`);
    },
    [deferredSearch, page, revisions.reservations],
  );

  useEffect(() => {
    async function loadHistory() {
      if (!selectedGuest) {
        setHistory([]);
        return;
      }
      setHistoryLoading(true);
      try {
        const nextHistory = await apiFetch<Reservation[]>(`guests/${selectedGuest.id}/history`);
        setHistory(nextHistory);
      } finally {
        setHistoryLoading(false);
      }
    }

    void loadHistory();
  }, [selectedGuest]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guest relations"
        title="Guest management"
        description="Maintain guest identity records, service preferences, unpaid balance context, and reservation history for repeat-stay experiences."
        actionLabel="Add guest"
        actionHref="/guests/new"
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <Card>
            <input
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              placeholder="Search by guest name, email, phone, or ID number..."
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
            />
          </Card>

          {isLoading ? (
            <LoadingCard label="Loading guest profiles..." />
          ) : error ? (
            <Card>
              <p className="text-sm text-rose-600">{error}</p>
            </Card>
          ) : data.items.length === 0 ? (
            <EmptyState title="No guests found" description="Try adjusting your guest search terms." />
          ) : (
            <TableShell>
              <Table>
                <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Guest</th>
                    <th className="px-6 py-4">Profile</th>
                    <th className="px-6 py-4">Contact</th>
                    <th className="px-6 py-4">Balance</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.items.map((guest) => (
                    <tr key={guest.id}>
                      <td className="px-6 py-4">
                        <button className="text-left" onClick={() => setSelectedGuest(guest)}>
                          <div className="font-semibold text-slate-950">{guest.full_name}</div>
                          <div className="text-xs text-slate-400">{guest.address}</div>
                        </button>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        <div className="flex flex-wrap items-center gap-2">
                          {guest.vip ? (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                              {guest.vip_tier ?? "VIP"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                              Standard
                            </span>
                          )}
                          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
                            {guest.stay_count} stays
                          </span>
                        </div>
                        <div className="mt-2 text-xs text-slate-400">
                          {guest.preferred_room_type ? `Prefers ${guest.preferred_room_type}` : "No room preference saved"}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        <div>{guest.email}</div>
                        <div className="text-xs text-slate-400">{guest.phone_number}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        <div className="font-medium text-slate-900">{formatCurrency(guest.unpaid_balance)}</div>
                        <div className="text-xs text-slate-400">
                          {guest.id_type} - {guest.id_number}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <Button variant="secondary" onClick={() => setSelectedGuest(guest)}>
                            Profile
                          </Button>
                          <Link href={`/guests/${guest.id}/edit`}>
                            <Button variant="secondary">Edit</Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <PaginationControls
                page={data.page}
                pageSize={data.page_size}
                total={data.total}
                onPageChange={setPage}
              />
            </TableShell>
          )}
        </div>

        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Guest profile panel</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">
              {selectedGuest ? selectedGuest.full_name : "Select a guest"}
            </h3>
          </div>

          {!selectedGuest ? (
            <p className="text-sm text-slate-500">Choose a guest from the table to review their service profile.</p>
          ) : historyLoading ? (
            <LoadingCard label="Loading guest history..." />
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Guest status</p>
                  <div className="mt-2 flex items-center gap-2">
                    {selectedGuest.vip ? (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                        {selectedGuest.vip_tier ?? "VIP"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        Standard
                      </span>
                    )}
                    <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
                      {selectedGuest.stay_count} stays
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-950 p-4 text-white">
                  <p className="text-sm text-slate-300">Outstanding balance</p>
                  <p className="mt-2 text-2xl font-semibold">{formatCurrency(selectedGuest.unpaid_balance)}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Preferences</p>
                <p className="mt-2 text-sm text-slate-600">
                  {selectedGuest.preferences ?? "No service preferences saved."}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Profile notes</p>
                <p className="mt-2 text-sm text-slate-600">
                  {selectedGuest.notes ?? "No repeat-stay notes saved for this guest."}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Identity and file record</p>
                <p className="mt-2 text-sm text-slate-600">
                  {selectedGuest.id_type} - {selectedGuest.id_number}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Preferred room type: {selectedGuest.preferred_room_type ?? "Not set"}
                </p>
                {selectedGuest.document_url ? (
                  <a
                    className="mt-3 inline-flex text-sm font-semibold text-slate-900 underline underline-offset-4"
                    href={selectedGuest.document_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open saved document
                  </a>
                ) : null}
              </div>

              {history.length === 0 ? (
                <EmptyState title="No reservations yet" description="This guest does not have reservation history yet." />
              ) : (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Stay history</p>
                    <h4 className="mt-2 text-lg font-semibold text-slate-950">Latest reservations</h4>
                  </div>
                  {history.map((reservation) => (
                    <div key={reservation.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-900">{reservation.booking_code}</p>
                          <p className="text-sm text-slate-500">
                            Room {reservation.room.room_number} - {formatDate(reservation.check_in_date)} to{" "}
                            {formatDate(reservation.check_out_date)}
                          </p>
                        </div>
                        <StatusBadge value={reservation.booking_status} />
                      </div>
                      <p className="mt-3 text-sm text-slate-600">
                        Total billed: {formatCurrency(reservation.total_amount)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
