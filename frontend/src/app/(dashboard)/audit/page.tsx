"use client";

import { useDeferredValue, useState } from "react";

import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingCard } from "@/components/ui/loading-card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { AuditLog, PaginatedResponse } from "@/lib/types";
import { formatDate } from "@/lib/utils";


export default function AuditPage() {
  const { revisions } = useLiveUpdates();
  const [resourceType, setResourceType] = useState("");
  const [resourceId, setResourceId] = useState("");
  const [page, setPage] = useState(1);
  const deferredResourceType = useDeferredValue(resourceType);
  const deferredResourceId = useDeferredValue(resourceId);

  const { data, error, isLoading } = useResource<PaginatedResponse<AuditLog>>(
    {
      items: [],
      total: 0,
      page: 1,
      page_size: 20,
      sort: { by: "created_at", direction: "desc" },
    },
    () => {
      const params = new URLSearchParams();
      if (deferredResourceType) params.set("resource_type", deferredResourceType);
      if (deferredResourceId) params.set("resource_id", deferredResourceId);
      params.set("page", String(page));
      params.set("page_size", "20");
      return apiFetch(`audit-logs?${params.toString()}`);
    },
    [deferredResourceType, deferredResourceId, page, revisions.dashboard],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit"
        title="Audit history"
        description="Review who changed rooms, reservations, payments, settings, tasks, and approvals across the hotel platform."
      />

      <Card className="grid gap-4 md:grid-cols-2">
        <input
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          placeholder="Filter by resource type, e.g. Reservation"
          value={resourceType}
          onChange={(event) => {
            setPage(1);
            setResourceType(event.target.value);
          }}
        />
        <input
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          placeholder="Filter by resource ID"
          value={resourceId}
          onChange={(event) => {
            setPage(1);
            setResourceId(event.target.value);
          }}
        />
      </Card>

      {isLoading ? (
        <LoadingCard label="Loading audit history..." />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : data.items.length === 0 ? (
        <EmptyState title="No audit logs found" description="Try clearing the filters or generate new activity." />
      ) : (
        <TableShell>
          <Table>
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
              <tr>
                <th className="px-6 py-4">Actor</th>
                <th className="px-6 py-4">Action</th>
                <th className="px-6 py-4">Resource</th>
                <th className="px-6 py-4">Detail</th>
                <th className="px-6 py-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.items.map((log) => (
                <tr key={log.id}>
                  <td className="px-6 py-4 text-slate-600">{log.actor_name ?? "System"}</td>
                  <td className="px-6 py-4 font-semibold text-slate-950">{log.action}</td>
                  <td className="px-6 py-4 text-slate-600">
                    {log.resource_type}
                    {log.resource_id ? ` #${log.resource_id}` : ""}
                  </td>
                  <td className="px-6 py-4 text-slate-600">{log.detail}</td>
                  <td className="px-6 py-4 text-slate-600">{formatDate(log.created_at, "dd MMM yyyy, HH:mm")}</td>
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
  );
}
