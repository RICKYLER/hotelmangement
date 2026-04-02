"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { ReservationForm } from "@/components/forms/reservation-form";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Guest, Room } from "@/lib/types";


interface ReservationOptions {
  guests: Guest[];
  rooms: Room[];
}


export default function NewReservationPage() {
  const { data, error, isLoading } = useResource<ReservationOptions>(
    { guests: [], rooms: [] },
    async () => {
      const [guests, rooms] = await Promise.all([apiFetch<Guest[]>("guests"), apiFetch<Room[]>("rooms")]);
      return {
        guests,
        rooms: rooms.filter((room) => room.status !== "Maintenance"),
      };
    },
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Front desk"
        title="Create reservation"
        description="Check room availability, assign a guest, and prepare the booking for confirmation or immediate arrival."
      />
      {isLoading ? (
        <LoadingCard />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : (
        <ReservationForm guests={data.guests} rooms={data.rooms} />
      )}
    </div>
  );
}
