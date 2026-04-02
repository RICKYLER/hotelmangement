"use client";

import { useParams } from "next/navigation";

import { RoomForm } from "@/components/forms/room-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Room } from "@/lib/types";


export default function EditRoomPage() {
  const params = useParams<{ id: string }>();
  const { data, error, isLoading } = useResource<Room | null>(
    null,
    () => apiFetch(`rooms/${params.id}`),
    [params.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Edit room"
        description="Update room details, pricing, occupancy capacity, or maintenance state."
      />
      {isLoading ? (
        <LoadingCard />
      ) : error || !data ? (
        <Card>
          <p className="text-sm text-rose-600">{error ?? "Room not found."}</p>
        </Card>
      ) : (
        <RoomForm mode="edit" initialValues={data} />
      )}
    </div>
  );
}
