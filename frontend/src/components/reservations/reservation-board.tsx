"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { useMemo, useState } from "react";

import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { CalendarReservation, Room } from "@/lib/types";
import { cn } from "@/lib/utils";


const roomLabelWidth = 180;
const dayWidth = 96;

interface ReservationBoardProps {
  rooms: Room[];
  calendar: CalendarReservation[];
  days: Date[];
  onMove: (payload: { reservationId: number; newRoomId: number; newCheckInDate: string }) => Promise<void>;
  onSelectReservation: (reservationId: number) => void;
}

function BoardCell({
  roomId,
  day,
}: {
  roomId: number;
  day: Date;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `cell:${roomId}:${format(day, "yyyy-MM-dd")}`,
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "h-full border-l border-slate-200",
        isOver ? "bg-sky-100/80" : "bg-transparent",
      )}
      style={{ width: dayWidth }}
    />
  );
}

function ReservationChip({
  reservation,
  left,
  width,
  onSelect,
  dimmed = false,
}: {
  reservation: CalendarReservation;
  left: number;
  width: number;
  onSelect: (reservationId: number) => void;
  dimmed?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `reservation:${reservation.id}`,
  });
  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
      }
    : undefined;

  return (
    <button
      ref={setNodeRef}
      className={cn(
        "absolute top-2 flex h-14 items-center rounded-2xl border border-sky-300 bg-sky-100 px-3 text-left shadow-sm transition hover:border-sky-400 hover:bg-sky-50",
        isDragging || dimmed ? "opacity-50" : "opacity-100",
      )}
      style={{
        left,
        width,
        ...style,
      }}
      onClick={() => onSelect(reservation.id)}
      {...listeners}
      {...attributes}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-sky-900">{reservation.guest_name}</p>
        <p className="truncate text-xs text-sky-700">
          {reservation.booking_code} · {reservation.room_number}
        </p>
      </div>
    </button>
  );
}

export function ReservationBoard({
  rooms,
  calendar,
  days,
  onMove,
  onSelectReservation,
}: ReservationBoardProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [activeReservationId, setActiveReservationId] = useState<number | null>(null);
  const boardStart = days[0];
  const boardEnd = days[days.length - 1];

  const reservationsByRoom = useMemo(() => {
    const grouped = new Map<number, CalendarReservation[]>();
    for (const room of rooms) {
      grouped.set(room.id, []);
    }
    for (const reservation of calendar) {
      if (!grouped.has(reservation.room_id)) continue;
      grouped.get(reservation.room_id)?.push(reservation);
    }
    for (const [roomId, reservations] of grouped.entries()) {
      grouped.set(
        roomId,
        reservations.sort((left, right) => left.check_in_date.localeCompare(right.check_in_date)),
      );
    }
    return grouped;
  }, [calendar, rooms]);

  const activeReservation = useMemo(
    () => calendar.find((reservation) => reservation.id === activeReservationId) ?? null,
    [activeReservationId, calendar],
  );

  function cardPosition(reservation: CalendarReservation) {
    const rawStart = parseISO(reservation.check_in_date);
    const rawEnd = parseISO(reservation.check_out_date);
    const visibleStart = rawStart < boardStart ? boardStart : rawStart;
    const visibleEnd = rawEnd > boardEnd ? boardEnd : rawEnd;
    const left = roomLabelWidth + differenceInCalendarDays(visibleStart, boardStart) * dayWidth + 6;
    const visibleDays = Math.max(1, differenceInCalendarDays(visibleEnd, visibleStart) + 1);
    const width = visibleDays * dayWidth - 12;
    return { left, width };
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveReservationId(null);
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    if (!overId || !activeId.startsWith("reservation:") || !overId.startsWith("cell:")) {
      return;
    }
    const reservationId = Number(activeId.split(":")[1]);
    const [, roomIdText, dateText] = overId.split(":");
    const nextRoomId = Number(roomIdText);
    await onMove({
      reservationId,
      newRoomId: nextRoomId,
      newCheckInDate: dateText,
    });
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-200 px-6 py-4">
        <p className="text-sm font-semibold text-slate-950">Drag-and-drop reservation board</p>
        <p className="mt-1 text-sm text-slate-500">
          Drag bookings across rooms or future dates to reassign inventory and shift stays with conflict protection.
        </p>
      </div>

      <div className="overflow-x-auto">
        <DndContext
          sensors={sensors}
          onDragStart={(event) => setActiveReservationId(Number(String(event.active.id).split(":")[1]))}
          onDragEnd={(event) => void handleDragEnd(event)}
          onDragCancel={() => setActiveReservationId(null)}
        >
          <div style={{ minWidth: roomLabelWidth + days.length * dayWidth }}>
            <div className="flex border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
              <div className="shrink-0 px-4 py-3" style={{ width: roomLabelWidth }}>
                Room
              </div>
              {days.map((day) => (
                <div key={day.toISOString()} className="shrink-0 px-4 py-3" style={{ width: dayWidth }}>
                  {format(day, "EEE dd")}
                </div>
              ))}
            </div>

            {rooms.map((room) => (
              <div key={room.id} className="relative flex border-b border-slate-200 text-sm">
                <div className="shrink-0 px-4 py-4" style={{ width: roomLabelWidth }}>
                  <p className="font-semibold text-slate-950">#{room.room_number}</p>
                  <p className="text-xs text-slate-400">{room.room_type}</p>
                  <div className="mt-2">
                    <StatusBadge value={room.operations?.housekeeping_status ?? "Clean"} />
                  </div>
                </div>
                <div className="relative flex h-[4.75rem] flex-1">
                  {days.map((day) => (
                    <BoardCell key={`${room.id}-${day.toISOString()}`} roomId={room.id} day={day} />
                  ))}
                  {reservationsByRoom.get(room.id)?.map((reservation) => {
                    const { left, width } = cardPosition(reservation);
                    return (
                      <ReservationChip
                        key={reservation.id}
                        reservation={reservation}
                        left={left - roomLabelWidth}
                        width={width}
                        onSelect={onSelectReservation}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <DragOverlay>
            {activeReservation ? (
              <div className="rounded-2xl border border-sky-300 bg-sky-100 px-4 py-3 shadow-xl">
                <p className="font-semibold text-sky-900">{activeReservation.guest_name}</p>
                <p className="text-sm text-sky-700">{activeReservation.booking_code}</p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </Card>
  );
}
