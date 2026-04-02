"use client";

import { differenceInCalendarDays, format } from "date-fns";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName, textareaClassName } from "@/components/ui/field";
import { apiFetch } from "@/lib/api";
import type { Guest, Room } from "@/lib/types";


interface ReservationFormValues {
  guest_id: number;
  room_id: number;
  check_in_date: string;
  check_out_date: string;
  guests_count: number;
  extra_charges: number;
  booking_status: "Pending" | "Confirmed" | "Checked-in";
  special_requests: string;
}


export function ReservationForm({
  guests,
  rooms,
}: {
  guests: Guest[];
  rooms: Room[];
}) {
  const router = useRouter();
  const today = format(new Date(), "yyyy-MM-dd");
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = format(tomorrowDate, "yyyy-MM-dd");
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReservationFormValues>({
    defaultValues: {
      guest_id: guests[0]?.id ?? 0,
      room_id: rooms[0]?.id ?? 0,
      check_in_date: today,
      check_out_date: tomorrow,
      guests_count: 2,
      extra_charges: 0,
      booking_status: "Confirmed",
      special_requests: "",
    },
  });

  const selectedRoomId = useWatch({ control, name: "room_id" });
  const selectedGuestId = useWatch({ control, name: "guest_id" });
  const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
  const selectedGuest = guests.find((guest) => guest.id === selectedGuestId);
  const checkInDate = useWatch({ control, name: "check_in_date" });
  const checkOutDate = useWatch({ control, name: "check_out_date" });

  const preview = useMemo(() => {
    if (!selectedRoom || !checkInDate || !checkOutDate) return { nights: 0, subtotal: 0 };
    const nights = differenceInCalendarDays(new Date(checkOutDate), new Date(checkInDate));
    return {
      nights: Math.max(nights, 0),
      subtotal: Math.max(nights, 0) * selectedRoom.price_per_night,
    };
  }, [selectedRoom, checkInDate, checkOutDate]);

  async function onSubmit(values: ReservationFormValues) {
    try {
      await apiFetch("reservations", {
        method: "POST",
        body: JSON.stringify({
          ...values,
          guest_id: Number(values.guest_id),
          room_id: Number(values.room_id),
          guests_count: Number(values.guests_count),
          extra_charges: Number(values.extra_charges),
        }),
      });
      toast.success("Reservation created successfully.");
      router.push("/reservations");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create reservation.");
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <Card>
        <form className="grid gap-6 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
          <Field label="Guest" error={errors.guest_id?.message}>
            <select className={inputClassName} {...register("guest_id", { valueAsNumber: true })}>
              {guests.map((guest) => (
                <option key={guest.id} value={guest.id}>
                  {guest.full_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Room" error={errors.room_id?.message}>
            <select className={inputClassName} {...register("room_id", { valueAsNumber: true })}>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.room_number} - {room.room_type}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Check-in date" error={errors.check_in_date?.message}>
            <input type="date" className={inputClassName} {...register("check_in_date", { required: true })} />
          </Field>
          <Field label="Check-out date" error={errors.check_out_date?.message}>
            <input type="date" className={inputClassName} {...register("check_out_date", { required: true })} />
          </Field>
          <Field label="Number of guests" error={errors.guests_count?.message}>
            <input
              type="number"
              className={inputClassName}
              {...register("guests_count", { required: true, valueAsNumber: true, min: 1 })}
            />
          </Field>
          <Field label="Booking status" error={errors.booking_status?.message}>
            <select className={inputClassName} {...register("booking_status", { required: true })}>
              {["Pending", "Confirmed", "Checked-in"].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Extra charges" error={errors.extra_charges?.message}>
            <input
              type="number"
              className={inputClassName}
              {...register("extra_charges", { required: true, valueAsNumber: true, min: 0 })}
            />
          </Field>
          <Field label="Special requests" className="md:col-span-2">
            <textarea
              className={textareaClassName}
              placeholder="Airport transfer, late check-in, dietary notes..."
              {...register("special_requests")}
            />
          </Field>
          <div className="md:col-span-2 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create reservation"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Pricing preview</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-950">
            {selectedRoom ? `${selectedRoom.room_number} - ${selectedRoom.room_type}` : "Select a room"}
          </h3>
        </div>
        <div className="grid gap-4">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Nightly rate</p>
            <p className="mt-2 text-xl font-semibold text-slate-950">${selectedRoom?.price_per_night ?? 0}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Projected nights</p>
            <p className="mt-2 text-xl font-semibold text-slate-950">{preview.nights}</p>
          </div>
          <div className="rounded-2xl bg-slate-950 p-4 text-white">
            <p className="text-sm text-slate-300">Room subtotal</p>
            <p className="mt-2 text-2xl font-semibold">${preview.subtotal}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Housekeeping state</p>
            <p className="mt-2 text-xl font-semibold text-slate-950">
              {selectedRoom?.operations?.housekeeping_status ?? "Not set"}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              {selectedRoom?.operations?.notes ?? "No operational notes for this room."}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Guest profile</p>
            <p className="mt-2 text-xl font-semibold text-slate-950">{selectedGuest?.full_name ?? "Select a guest"}</p>
            <p className="mt-2 text-sm text-slate-500">
              {selectedGuest?.vip ? `${selectedGuest.vip_tier ?? "VIP"} guest` : "Standard guest profile"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {selectedGuest?.preferences ?? "No saved guest preferences."}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
