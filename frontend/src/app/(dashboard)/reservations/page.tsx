"use client";

import { eachDayOfInterval } from "date-fns";
import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";

import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { CommunicationPanel } from "@/components/shared/communication-panel";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { ReservationBoard } from "@/components/reservations/reservation-board";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch, apiFetchRaw } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type {
  CalendarReservation,
  PaginatedResponse,
  Reservation,
  ReservationBoardMoveConflict,
  Room,
  SavedFilter,
} from "@/lib/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";


interface ReservationPageData {
  reservations: PaginatedResponse<Reservation>;
  calendar: CalendarReservation[];
  rooms: PaginatedResponse<Room>;
}


export default function ReservationsPage() {
  const { revisions } = useLiveUpdates();
  const [search, setSearch] = useState("");
  const [bookingStatus, setBookingStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedReservationId, setSelectedReservationId] = useState<number | null>(null);
  const [workflowReservationId, setWorkflowReservationId] = useState<number | null>(null);
  const [extendDate, setExtendDate] = useState("");
  const [moveRoomId, setMoveRoomId] = useState<number>(0);
  const [boardConflict, setBoardConflict] = useState<ReservationBoardMoveConflict | null>(null);
  const deferredSearch = useDeferredValue(search);
  const { data: savedFilters, refetch: refetchSavedFilters } = useResource<SavedFilter[]>(
    [],
    () => apiFetch<SavedFilter[]>("saved-filters?resource=reservations"),
    [],
  );

  const { data, error, isLoading, refetch } = useResource<ReservationPageData>(
    {
      reservations: { items: [], total: 0, page: 1, page_size: 10, sort: { by: "created_at", direction: "desc" } },
      calendar: [],
      rooms: { items: [], total: 0, page: 1, page_size: 100, sort: { by: "room_number", direction: "asc" } },
    },
    async () => {
      const params = new URLSearchParams();
      if (deferredSearch) params.set("search", deferredSearch);
      if (bookingStatus) params.set("booking_status", bookingStatus);
      if (paymentStatus) params.set("payment_status", paymentStatus);
      params.set("page", String(page));
      params.set("page_size", "10");
      const [reservations, calendar, rooms] = await Promise.all([
        apiFetch<PaginatedResponse<Reservation>>(`reservations?${params.toString()}`),
        apiFetch<CalendarReservation[]>("reservations/calendar?days=14"),
        apiFetch<PaginatedResponse<Room>>("rooms?page=1&page_size=100&sort_by=room_number&sort_dir=asc"),
      ]);
      return { reservations, calendar, rooms };
    },
    [deferredSearch, bookingStatus, paymentStatus, page, revisions.reservations, revisions.billing],
  );

  const [calendarDays] = useState(() => {
    const start = new Date();
    const end = new Date(start);
    end.setDate(start.getDate() + 13);
    return eachDayOfInterval({ start, end });
  });

  const activeReservationId = useMemo(() => {
    if (selectedReservationId && data.reservations.items.some((item) => item.id === selectedReservationId)) {
      return selectedReservationId;
    }
    return data.reservations.items[0]?.id ?? null;
  }, [data.reservations.items, selectedReservationId]);

  const selectedReservation = useMemo(
    () => data.reservations.items.find((item) => item.id === activeReservationId) ?? null,
    [activeReservationId, data.reservations.items],
  );

  const availableRoomsForMove = useMemo(
    () => data.rooms.items.filter((room) => room.id !== selectedReservation?.room_id && room.status !== "Maintenance"),
    [data.rooms.items, selectedReservation?.room_id],
  );

  const displayedExtendDate =
    workflowReservationId === activeReservationId ? extendDate : selectedReservation?.check_out_date ?? "";
  const displayedMoveRoomId =
    workflowReservationId === activeReservationId
      ? moveRoomId
      : availableRoomsForMove[0]?.id ?? selectedReservation?.room_id ?? 0;

  function selectReservation(reservationId: number) {
    const reservation = data.reservations.items.find((item) => item.id === reservationId);
    const nextAvailableRoomId =
      data.rooms.items.find((room) => room.id !== reservation?.room_id && room.status !== "Maintenance")?.id ??
      reservation?.room_id ??
      0;
    setSelectedReservationId(reservationId);
    setWorkflowReservationId(reservationId);
    setExtendDate(reservation?.check_out_date ?? "");
    setMoveRoomId(nextAvailableRoomId);
  }

  async function runAction(reservationId: number, action: "check-in" | "check-out" | "cancel") {
    try {
      await apiFetch(`reservations/${reservationId}/${action}`, { method: "POST" });
      toast.success(`Reservation ${action.replace("-", " ")} completed.`);
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update reservation.");
    }
  }

  async function extendStay() {
    if (!selectedReservation || !displayedExtendDate) return;
    try {
      await apiFetch(`reservations/${selectedReservation.id}/extend-stay`, {
        method: "POST",
        body: JSON.stringify({ new_check_out_date: displayedExtendDate }),
      });
      toast.success("Stay extended successfully.");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to extend stay.");
    }
  }

  async function moveRoom() {
    if (!selectedReservation || !displayedMoveRoomId || displayedMoveRoomId === selectedReservation.room_id) return;
    try {
      await apiFetch(`reservations/${selectedReservation.id}/move-room`, {
        method: "POST",
        body: JSON.stringify({ new_room_id: displayedMoveRoomId }),
      });
      toast.success("Room move completed.");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to move reservation.");
    }
  }

  async function moveOnBoard(payload: { reservationId: number; newRoomId: number; newCheckInDate: string }) {
    const response = await apiFetchRaw("reservations/board/move", {
      method: "POST",
      body: JSON.stringify({
        reservation_id: payload.reservationId,
        new_room_id: payload.newRoomId,
        new_check_in_date: payload.newCheckInDate,
      }),
    });

    if (response.status === 409) {
      const conflictPayload = (await response.json()) as { detail: ReservationBoardMoveConflict };
      setBoardConflict(conflictPayload.detail);
      return;
    }

    if (!response.ok) {
      const errorPayload = (await response.json().catch(() => undefined)) as { detail?: string } | undefined;
      throw new Error(errorPayload?.detail || "Unable to move reservation on board.");
    }

    setBoardConflict(null);
    toast.success("Reservation board updated.");
    await refetch();
  }

  async function saveCurrentFilter() {
    try {
      await apiFetch("saved-filters", {
        method: "POST",
        body: JSON.stringify({
          resource: "reservations",
          name: `Reservation filter ${savedFilters.length + 1}`,
          query: {
            search: deferredSearch || "",
            booking_status: bookingStatus || "",
            payment_status: paymentStatus || "",
          },
        }),
      });
      toast.success("Current filter saved.");
      await refetchSavedFilters();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save filter.");
    }
  }

  function applySavedFilter(filter: SavedFilter) {
    setSearch(String(filter.query.search ?? ""));
    setBookingStatus(String(filter.query.booking_status ?? ""));
    setPaymentStatus(String(filter.query.payment_status ?? ""));
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Front desk"
        title="Reservations"
        description="Manage room assignment, arrival workflow, departure workflow, room moves, stay extensions, and a live seven-day reservation board."
        actionLabel="New reservation"
        actionHref="/reservations/new"
      />

      <Card className="grid gap-4 md:grid-cols-3">
        <input
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          placeholder="Search by booking code, guest, or room..."
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
        />
        <select
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          value={bookingStatus}
          onChange={(event) => {
            setPage(1);
            setBookingStatus(event.target.value);
          }}
        >
          <option value="">All booking statuses</option>
          {["Pending", "Confirmed", "Checked-in", "Checked-out", "Cancelled"].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          value={paymentStatus}
          onChange={(event) => {
            setPage(1);
            setPaymentStatus(event.target.value);
          }}
        >
          <option value="">All payment statuses</option>
          {["Paid", "Unpaid", "Partial"].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </Card>

      {savedFilters.length > 0 ? (
        <Card className="space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Saved filters</p>
              <h3 className="mt-2 text-lg font-semibold text-slate-950">Reuse front-desk search presets</h3>
            </div>
            <Button variant="secondary" onClick={() => void saveCurrentFilter()}>
              Save current filter
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {savedFilters.map((filter) => (
              <Button key={filter.id} variant="ghost" className="rounded-full" onClick={() => applySavedFilter(filter)}>
                {filter.name}
              </Button>
            ))}
          </div>
        </Card>
      ) : (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => void saveCurrentFilter()}>
            Save current filter
          </Button>
        </div>
      )}

      {isLoading ? (
        <LoadingCard label="Loading reservations..." />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : (
        <>
          <ReservationBoard
            rooms={data.rooms.items}
            calendar={data.calendar}
            days={calendarDays}
            onMove={moveOnBoard}
            onSelectReservation={selectReservation}
          />

          {boardConflict ? (
            <Card className="space-y-4 border border-amber-200 bg-amber-50">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-700">Board conflict</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-950">Selected move overlaps another stay</h3>
              </div>
              <div className="grid gap-3">
                {boardConflict.conflicts.map((conflict) => {
                  const room = data.rooms.items.find((item) => item.id === conflict.room_id);
                  return (
                    <div key={`${conflict.reservation_id}-${conflict.room_id}`} className="rounded-2xl bg-white p-4">
                      <p className="font-semibold text-slate-900">
                        {conflict.booking_code} · {conflict.guest_name}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Room {room?.room_number ?? conflict.room_id} is occupied on {conflict.occupied_dates.join(", ")}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-white p-4 text-sm text-slate-600">
                Suggested alternative rooms:{" "}
                <span className="font-semibold text-slate-900">
                  {boardConflict.suggested_rooms
                    .map((roomId) => data.rooms.items.find((room) => room.id === roomId)?.room_number ?? String(roomId))
                    .join(", ") || "No alternatives available"}
                </span>
              </div>
              <div className="flex justify-end">
                <Button variant="secondary" onClick={() => setBoardConflict(null)}>
                  Close
                </Button>
              </div>
            </Card>
          ) : null}

          {data.reservations.items.length === 0 ? (
            <EmptyState title="No reservations found" description="Adjust the filters or add a new reservation." />
          ) : (
            <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
              <TableShell>
                <Table>
                  <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Booking</th>
                      <th className="px-6 py-4">Guest</th>
                      <th className="px-6 py-4">Stay</th>
                      <th className="px-6 py-4">Payment</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Amount</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.reservations.items.map((reservation) => (
                      <tr
                        key={reservation.id}
                        className={cn(
                          "transition hover:bg-slate-50/80",
                          activeReservationId === reservation.id ? "bg-sky-50/70" : "",
                        )}
                      >
                        <td className="px-6 py-4 font-semibold text-slate-950">{reservation.booking_code}</td>
                        <td className="px-6 py-4 text-slate-600">
                          <button className="text-left" onClick={() => selectReservation(reservation.id)}>
                            <div>{reservation.guest.full_name}</div>
                            <div className="text-xs text-slate-400">Room {reservation.room.room_number}</div>
                          </button>
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          {formatDate(reservation.check_in_date)} - {formatDate(reservation.check_out_date)}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge value={reservation.payment_status} />
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge value={reservation.booking_status} />
                        </td>
                        <td className="px-6 py-4 text-slate-950">{formatCurrency(reservation.total_amount)}</td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                            <Button variant="secondary" onClick={() => selectReservation(reservation.id)}>
                              Manage
                            </Button>
                            {reservation.booking_status === "Confirmed" || reservation.booking_status === "Pending" ? (
                              <Button variant="secondary" onClick={() => void runAction(reservation.id, "check-in")}>
                                Check-in
                              </Button>
                            ) : null}
                            {reservation.booking_status === "Checked-in" ? (
                              <Button variant="secondary" onClick={() => void runAction(reservation.id, "check-out")}>
                                Check-out
                              </Button>
                            ) : null}
                            {reservation.booking_status !== "Cancelled" && reservation.booking_status !== "Checked-out" ? (
                              <Button variant="danger" onClick={() => void runAction(reservation.id, "cancel")}>
                                Cancel
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <PaginationControls
                  page={data.reservations.page}
                  pageSize={data.reservations.page_size}
                  total={data.reservations.total}
                  onPageChange={setPage}
                />
              </TableShell>

              <div className="space-y-6">
              <Card className="space-y-6">
                {!selectedReservation ? (
                  <p className="text-sm text-slate-500">Choose a reservation to manage the front-desk workflow.</p>
                ) : (
                  <>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Front desk workflow</p>
                      <h3 className="mt-2 text-xl font-semibold text-slate-950">{selectedReservation.booking_code}</h3>
                      <p className="mt-2 text-sm text-slate-500">
                        {selectedReservation.guest.full_name} in room {selectedReservation.room.room_number}
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl bg-slate-50 p-4">
                        <p className="text-sm text-slate-500">Stay window</p>
                        <p className="mt-2 font-semibold text-slate-950">
                          {formatDate(selectedReservation.check_in_date)} to {formatDate(selectedReservation.check_out_date)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-slate-950 p-4 text-white">
                        <p className="text-sm text-slate-300">Balance due</p>
                        <p className="mt-2 text-2xl font-semibold">
                          {formatCurrency(selectedReservation.invoice?.balance_due ?? 0)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm font-semibold text-slate-900">Guest and arrival notes</p>
                      <p className="mt-2 text-sm text-slate-600">
                        {selectedReservation.special_requests ?? "No special requests recorded for this stay."}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        Payment status: {selectedReservation.payment_status}. Room operations:{" "}
                        {selectedReservation.room.operations?.housekeeping_status ?? "Not set"}.
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Extend stay</p>
                        <h4 className="mt-2 text-lg font-semibold text-slate-950">Late departure and stay extension</h4>
                      </div>
                      <div className="flex gap-3">
                        <input
                          type="date"
                          value={displayedExtendDate}
                          min={selectedReservation.check_out_date}
                          onChange={(event) => {
                            setWorkflowReservationId(activeReservationId);
                            setExtendDate(event.target.value);
                          }}
                          className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                        />
                        <Button onClick={() => void extendStay()}>Extend</Button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Room move</p>
                        <h4 className="mt-2 text-lg font-semibold text-slate-950">Move guest without recreating booking</h4>
                      </div>
                      <div className="flex gap-3">
                        <select
                          value={displayedMoveRoomId}
                          onChange={(event) => {
                            setWorkflowReservationId(activeReservationId);
                            setMoveRoomId(Number(event.target.value));
                          }}
                          className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                        >
                          {availableRoomsForMove.map((room) => (
                            <option key={room.id} value={room.id}>
                              {room.room_number} - {room.room_type} ({room.status})
                            </option>
                          ))}
                        </select>
                        <Button variant="secondary" onClick={() => void moveRoom()}>
                          Move room
                        </Button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                      Walk-in bookings can be created from the New reservation action. Payments can be settled in parts
                      from Billing, while this panel handles the live stay workflow.
                    </div>
                  </>
                )}
              </Card>
              <CommunicationPanel
                resourceType="Reservation"
                resourceId={selectedReservation?.id}
                defaultTemplateKey="reservation_confirmation"
                title="Guest communications"
                description="Preview and send booking confirmations, arrival reminders, or unpaid-balance alerts without leaving the reservation workspace."
              />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
