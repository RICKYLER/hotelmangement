"use client";

import { useParams } from "next/navigation";

import { GuestForm } from "@/components/forms/guest-form";
import { FileAssetsPanel } from "@/components/shared/file-assets-panel";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Guest } from "@/lib/types";


export default function EditGuestPage() {
  const params = useParams<{ id: string }>();
  const { data, error, isLoading } = useResource<Guest | null>(
    null,
    () => apiFetch(`guests/${params.id}`),
    [params.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guest relations"
        title="Edit guest"
        description="Update guest identity details, contact information, and profile records."
      />
      {isLoading ? (
        <LoadingCard />
      ) : error || !data ? (
        <Card>
          <p className="text-sm text-rose-600">{error ?? "Guest not found."}</p>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <GuestForm mode="edit" initialValues={data} />
          <FileAssetsPanel
            ownerType="Guest"
            ownerId={data.id}
            category="guest_id_document"
            title="Guest identity documents"
            description="Store passport scans, national IDs, or supporting check-in documents against the guest profile."
            emptyMessage="No guest documents have been uploaded yet."
          />
        </div>
      )}
    </div>
  );
}
