import { GuestForm } from "@/components/forms/guest-form";
import { PageHeader } from "@/components/shared/page-header";


export default function NewGuestPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guest relations"
        title="Add guest"
        description="Create a guest profile with contact details and identity information for reservations and billing."
      />
      <GuestForm mode="create" />
    </div>
  );
}
