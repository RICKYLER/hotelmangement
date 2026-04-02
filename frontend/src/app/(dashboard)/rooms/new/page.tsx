import { RoomForm } from "@/components/forms/room-form";
import { PageHeader } from "@/components/shared/page-header";


export default function NewRoomPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Add room"
        description="Create a new room record with nightly rate, capacity, floor assignment, and operational status."
      />
      <RoomForm mode="create" />
    </div>
  );
}
