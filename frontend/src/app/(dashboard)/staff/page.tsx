"use client";

import { useState } from "react";

import { StaffForm } from "@/components/forms/staff-form";
import { useAuth } from "@/components/providers/auth-provider";
import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { PaginatedResponse, StaffMember } from "@/lib/types";
import { formatDate } from "@/lib/utils";


export default function StaffPage() {
  const { user } = useAuth();
  const { revisions } = useLiveUpdates();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const { data, error, isLoading, refetch } = useResource<PaginatedResponse<StaffMember>>(
    {
      items: [],
      total: 0,
      page: 1,
      page_size: 10,
      sort: { by: "created_at", direction: "desc" },
    },
    () => apiFetch(`staff?page=${page}&page_size=10`),
    [page, revisions.operations],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People operations"
        title="Staff management"
        description="Coordinate shifts, role assignments, contact details, and operational staffing coverage for hotel teams."
      />

      {isLoading ? (
        <LoadingCard label="Loading staff data..." />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <TableShell>
            <Table>
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
                <tr>
                  <th className="px-6 py-4">Staff member</th>
                  <th className="px-6 py-4">Position</th>
                  <th className="px-6 py-4">Shift</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.items.map((member) => (
                  <tr key={member.id}>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-950">{member.full_name}</div>
                      <div className="text-xs text-slate-400">{member.email}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      <div>{member.position}</div>
                      <div className="text-xs text-slate-400">Added {formatDate(member.created_at)}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{member.shift}</td>
                    <td className="px-6 py-4 text-slate-600">{member.role}</td>
                    <td className="px-6 py-4">
                      <StatusBadge value={member.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      {user?.role === "Admin" ? (
                        <button className="text-sm font-semibold text-slate-900" onClick={() => setEditing(member)}>
                          Edit
                        </button>
                      ) : null}
                    </td>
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

          {user?.role === "Admin" ? (
            <StaffForm
              initialValues={editing}
              onSuccess={async () => {
                setEditing(null);
                await refetch();
              }}
            />
          ) : (
            <Card>
              <p className="text-sm text-slate-500">
                Reception and staff users have read-only visibility into staffing rosters. Admin users can update roles
                and shift coverage here.
              </p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
