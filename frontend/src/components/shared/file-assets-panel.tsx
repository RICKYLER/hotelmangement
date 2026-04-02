"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { FileAsset, FileAssetCategory } from "@/lib/types";
import { formatDate } from "@/lib/utils";


export function FileAssetsPanel({
  ownerType,
  ownerId,
  category,
  title,
  description,
  emptyMessage,
}: {
  ownerType: string;
  ownerId: number | null | undefined;
  category: FileAssetCategory;
  title: string;
  description: string;
  emptyMessage: string;
}) {
  const [uploading, setUploading] = useState(false);

  const { data, error, isLoading, refetch } = useResource<FileAsset[]>(
    [],
    () => {
      if (!ownerId) return Promise.resolve([]);
      const params = new URLSearchParams({
        owner_type: ownerType,
        owner_id: String(ownerId),
        category,
      });
      return apiFetch<FileAsset[]>(`files?${params.toString()}`);
    },
    [ownerId, ownerType, category],
  );

  async function uploadFile(file: File | null) {
    if (!file || !ownerId) return;
    const formData = new FormData();
    formData.append("upload", file);
    formData.append("owner_type", ownerType);
    formData.append("owner_id", String(ownerId));
    formData.append("category", category);

    setUploading(true);
    try {
      await apiFetch<FileAsset>("files/upload", {
        method: "POST",
        body: formData,
      });
      toast.success("File uploaded.");
      await refetch();
    } catch (uploadError) {
      toast.error(uploadError instanceof Error ? uploadError.message : "Unable to upload file.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteFile(assetId: number) {
    try {
      await apiFetch(`files/${assetId}`, { method: "DELETE" });
      toast.success("File deleted.");
      await refetch();
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "Unable to delete file.");
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Files</p>
        <h3 className="mt-2 text-xl font-semibold text-slate-950">{title}</h3>
        <p className="mt-2 text-sm text-slate-500">{description}</p>
      </div>

      {ownerId ? (
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600">
          <span>{uploading ? "Uploading..." : "Upload a file for this record"}</span>
          <input
            type="file"
            className="hidden"
            disabled={uploading}
            onChange={(event) => void uploadFile(event.target.files?.[0] ?? null)}
          />
          <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-900">Choose file</span>
        </label>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
          Save the parent record first before attaching files.
        </div>
      )}

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Loading files...</div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">{error}</div>
      ) : data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
          {emptyMessage}
        </div>
      ) : (
        <div className="grid gap-3">
          {data.map((asset) => (
            <div key={asset.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{asset.original_name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {Math.round(asset.size_bytes / 1024)} KB - uploaded {formatDate(asset.created_at, "dd MMM yyyy, HH:mm")}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a href={`/api/proxy/files/${asset.id}`} target="_blank" rel="noreferrer">
                    <span className="inline-flex h-11 items-center rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-50">
                      Open
                    </span>
                  </a>
                  <Button variant="danger" onClick={() => void deleteFile(asset.id)}>
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
