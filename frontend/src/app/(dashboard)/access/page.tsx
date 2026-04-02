"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { Permission, SystemUser } from "@/lib/types";


const permissionGroups: Array<{ label: string; permissions: Permission[] }> = [
  {
    label: "Front desk",
    permissions: ["dashboard.view", "rooms.view", "guests.view", "reservations.view", "billing.view"],
  },
  {
    label: "Operations",
    permissions: ["tasks.view", "tasks.manage", "approvals.view", "approvals.review", "audit.view"],
  },
  {
    label: "People and access",
    permissions: ["staff.view", "staff.manage", "users.manage"],
  },
  {
    label: "Commercial and reporting",
    permissions: ["billing.manage", "reports.view", "settings.view", "settings.manage"],
  },
  {
    label: "Inventory control",
    permissions: ["rooms.manage", "guests.manage", "reservations.manage"],
  },
];


export default function AccessPage() {
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const { data, error, isLoading, refetch } = useResource<SystemUser[]>(
    [],
    () => apiFetch<SystemUser[]>("users"),
    [],
  );

  const selectedUser = useMemo(
    () => data.find((user) => user.id === selectedUserId) ?? null,
    [data, selectedUserId],
  );

  useEffect(() => {
    if (!selectedUserId && data.length) {
      setSelectedUserId(data[0].id);
    }
  }, [data, selectedUserId]);

  useEffect(() => {
    async function loadPermissions() {
      if (!selectedUserId) return;
      setLoadingPermissions(true);
      try {
        const response = await apiFetch<{ permissions: Permission[] }>(`users/${selectedUserId}/permissions`);
        setPermissions(response.permissions);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to load permissions.");
      } finally {
        setLoadingPermissions(false);
      }
    }

    void loadPermissions();
  }, [selectedUserId]);

  function togglePermission(permission: Permission) {
    setPermissions((current) =>
      current.includes(permission) ? current.filter((item) => item !== permission) : [...current, permission],
    );
  }

  async function savePermissions() {
    if (!selectedUserId) return;
    try {
      await apiFetch(`users/${selectedUserId}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permissions }),
      });
      toast.success("Permissions updated.");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save permissions.");
    }
  }

  if (isLoading) {
    return <LoadingCard label="Loading access control..." />;
  }

  if (error) {
    return (
      <Card>
        <p className="text-sm text-rose-600">{error}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access"
        title="Fine-grained permissions"
        description="Manage users with permission overrides for finance, housekeeping leads, managers, and other non-standard hotel roles."
      />

      <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Users</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Access roster</h3>
          </div>
          <div className="grid gap-3">
            {data.map((user) => (
              <button
                key={user.id}
                className={`rounded-2xl border px-4 py-4 text-left transition ${
                  user.id === selectedUserId
                    ? "border-slate-900 bg-slate-950 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100"
                }`}
                onClick={() => setSelectedUserId(user.id)}
              >
                <p className="font-semibold">{user.full_name}</p>
                <p className={`mt-1 text-sm ${user.id === selectedUserId ? "text-slate-300" : "text-slate-500"}`}>
                  {user.username} - {user.role}
                </p>
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-6">
          {!selectedUser ? (
            <p className="text-sm text-slate-500">Select a user to review and adjust permissions.</p>
          ) : loadingPermissions ? (
            <LoadingCard label="Loading permission set..." />
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Permission editor</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">{selectedUser.full_name}</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Base role: {selectedUser.role}. Active overrides: {permissions.length}
                  </p>
                </div>
                <Button onClick={() => void savePermissions()}>Save permissions</Button>
              </div>

              <div className="grid gap-4">
                {permissionGroups.map((group) => (
                  <div key={group.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm font-semibold text-slate-900">{group.label}</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      {group.permissions.map((permission) => (
                        <label
                          key={permission}
                          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300"
                            checked={permissions.includes(permission)}
                            onChange={() => togglePermission(permission)}
                          />
                          <span>{permission}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
