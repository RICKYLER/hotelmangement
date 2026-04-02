"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { hasPermission } from "@/lib/access";
import { apiFetch } from "@/lib/api";
import { roomStatuses, roomTypes } from "@/lib/constants";
import { useResource } from "@/lib/hooks";
import type { PaginatedResponse, Room } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";


export default function RoomsPage() {
  const { user } = useAuth();
  const { revisions } = useLiveUpdates();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);

  const { data, error, isLoading, refetch } = useResource<PaginatedResponse<Room>>(
    {
      items: [],
      total: 0,
      page: 1,
      page_size: 10,
      sort: { by: "room_number", direction: "asc" },
    },
    () => {
      const params = new URLSearchParams();
      if (deferredSearch) params.set("search", deferredSearch);
      if (statusFilter) params.set("status", statusFilter);
      if (typeFilter) params.set("room_type", typeFilter);
      params.set("page", String(page));
      params.set("page_size", "10");
      params.set("sort_by", "room_number");
      params.set("sort_dir", "asc");
      return apiFetch(`rooms?${params.toString()}`);
    },
    [deferredSearch, statusFilter, typeFilter, page, revisions.operations],
  );

  async function removeRoom(id: number) {
    try {
      await apiFetch(`rooms/${id}`, { method: "DELETE" });
      toast.success("Room deleted.");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete room.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Room management"
        description="Control room stock, pricing, floor allocation, operational readiness, and maintenance visibility from one room inventory hub."
        actionLabel={hasPermission(user, "rooms.manage") ? "Add room" : undefined}
        actionHref={hasPermission(user, "rooms.manage") ? "/rooms/new" : undefined}
      />

      <Card className="grid gap-4 md:grid-cols-3">
        <input
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          placeholder="Search by room number..."
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
        />
        <select
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          value={statusFilter}
          onChange={(event) => {
            setPage(1);
            setStatusFilter(event.target.value);
          }}
        >
          <option value="">All statuses</option>
          {roomStatuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <select
          className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          value={typeFilter}
          onChange={(event) => {
            setPage(1);
            setTypeFilter(event.target.value);
          }}
        >
          <option value="">All room types</option>
          {roomTypes.map((roomType) => (
            <option key={roomType} value={roomType}>
              {roomType}
            </option>
          ))}
        </select>
      </Card>

      {isLoading ? (
        <LoadingCard label="Loading room inventory..." />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : data.items.length === 0 ? (
        <EmptyState title="No rooms found" description="Adjust your search or filters to see room records." />
      ) : (
        <TableShell>
          <Table>
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
              <tr>
                <th className="px-6 py-4">Room</th>
                <th className="px-6 py-4">Inventory</th>
                <th className="px-6 py-4">Operations</th>
                <th className="px-6 py-4">Rate</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.items.map((room) => (
                <tr key={room.id}>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-950">#{room.room_number}</div>
                    <div className="text-xs text-slate-400">{room.description}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    <div>{room.room_type}</div>
                    <div className="text-xs text-slate-400">
                      Floor {room.floor} - {room.capacity} guests
                    </div>
                    <div className="mt-2">
                      <StatusBadge value={room.status} />
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    <div className="flex items-center gap-2">
                      <StatusBadge value={room.operations?.housekeeping_status ?? "Clean"} />
                    </div>
                    <div className="mt-2 text-xs text-slate-400">
                      {room.operations?.notes ?? "No housekeeping notes saved."}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-950">
                    <div>{formatCurrency(room.price_per_night)}</div>
                    <div className="mt-1 text-xs text-slate-400">
                      {room.operations?.last_cleaned_at
                        ? `Cleaned ${formatDate(room.operations.last_cleaned_at, "dd MMM, HH:mm")}`
                        : "No cleaning timestamp"}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                      {hasPermission(user, "rooms.manage") ? (
                        <Link href={`/rooms/${room.id}/edit`}>
                          <Button variant="secondary">Edit</Button>
                        </Link>
                      ) : null}
                      <Link href="/operations">
                        <Button variant="secondary">Operations</Button>
                      </Link>
                      {hasPermission(user, "rooms.manage") ? (
                        <Button variant="danger" onClick={() => void removeRoom(room.id)}>
                          Delete
                        </Button>
                      ) : null}
                    </div>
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
      )}
    </div>
  );
}
