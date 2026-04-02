"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { FileAssetsPanel } from "@/components/shared/file-assets-panel";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { hasAnyPermission, hasPermission } from "@/lib/access";
import { apiFetch } from "@/lib/api";
import {
  approvalTypes,
  housekeepingStatuses,
  taskPriorities,
  taskTypes,
} from "@/lib/constants";
import { useResource } from "@/lib/hooks";
import type { ApprovalRequest, OperationTask, PaginatedResponse, Room, StaffMember } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";


interface OperationsPageData {
  rooms: PaginatedResponse<Room>;
  tasks: PaginatedResponse<OperationTask>;
  staff: PaginatedResponse<StaffMember>;
  approvals: ApprovalRequest[];
}

interface TaskDraft {
  room_id: string;
  assigned_staff_id: string;
  task_type: string;
  title: string;
  description: string;
  priority: string;
  due_at: string;
}

interface ApprovalDraft {
  request_type: string;
  resource_type: string;
  resource_id: string;
  amount: string;
  reason: string;
  payload: string;
}


function emptyTaskDraft(): TaskDraft {
  return {
    room_id: "",
    assigned_staff_id: "",
    task_type: "Housekeeping",
    title: "",
    description: "",
    priority: "Medium",
    due_at: "",
  };
}


function emptyApprovalDraft(): ApprovalDraft {
  return {
    request_type: "Refund",
    resource_type: "Reservation",
    resource_id: "",
    amount: "",
    reason: "",
    payload: "",
  };
}


export default function OperationsPage() {
  const { user } = useAuth();
  const { revisions } = useLiveUpdates();
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [roomDraftId, setRoomDraftId] = useState<number | null>(null);
  const [housekeepingStatus, setHousekeepingStatus] = useState("Clean");
  const [roomNotes, setRoomNotes] = useState("");
  const [taskDraft, setTaskDraft] = useState<TaskDraft>(emptyTaskDraft);
  const [approvalDraft, setApprovalDraft] = useState<ApprovalDraft>(emptyApprovalDraft);
  const [taskPage, setTaskPage] = useState(1);

  const { data, error, isLoading, refetch } = useResource<OperationsPageData>(
    {
      rooms: { items: [], total: 0, page: 1, page_size: 100, sort: { by: "room_number", direction: "asc" } },
      tasks: { items: [], total: 0, page: 1, page_size: 10, sort: { by: "created_at", direction: "desc" } },
      staff: { items: [], total: 0, page: 1, page_size: 100, sort: { by: "created_at", direction: "desc" } },
      approvals: [],
    },
    async () => {
      const [rooms, tasks, staff, approvals] = await Promise.all([
        apiFetch<PaginatedResponse<Room>>("rooms?page=1&page_size=100&sort_by=room_number&sort_dir=asc"),
        apiFetch<PaginatedResponse<OperationTask>>(`operations/tasks?page=${taskPage}&page_size=10`),
        apiFetch<PaginatedResponse<StaffMember>>("staff?page=1&page_size=100").catch(() => ({
          items: [],
          total: 0,
          page: 1,
          page_size: 100,
          sort: { by: "created_at", direction: "desc" },
        })),
        apiFetch<ApprovalRequest[]>("approvals").catch(() => []),
      ]);
      return { rooms, tasks, staff, approvals };
    },
    [taskPage, revisions.operations, revisions.approvals, revisions.night_audit],
  );

  const activeRoomId = useMemo(() => {
    if (selectedRoomId && data.rooms.items.some((room) => room.id === selectedRoomId)) {
      return selectedRoomId;
    }
    return data.rooms.items[0]?.id ?? null;
  }, [data.rooms.items, selectedRoomId]);

  const selectedRoom = useMemo(
    () => data.rooms.items.find((room) => room.id === activeRoomId) ?? null,
    [activeRoomId, data.rooms.items],
  );

  const openTasks = useMemo(
    () => data.tasks.items.filter((task) => task.status !== "Completed"),
    [data.tasks.items],
  );

  const dirtyRooms = useMemo(
    () => data.rooms.items.filter((room) => room.operations?.housekeeping_status === "Dirty"),
    [data.rooms.items],
  );

  const outOfServiceRooms = useMemo(
    () => data.rooms.items.filter((room) => room.operations?.housekeeping_status === "Out of Service"),
    [data.rooms.items],
  );

  const pendingApprovals = useMemo(
    () => data.approvals.filter((approval) => approval.status === "Pending"),
    [data.approvals],
  );

  const activeTask = useMemo(() => {
    if (selectedTaskId && data.tasks.items.some((task) => task.id === selectedTaskId)) {
      return data.tasks.items.find((task) => task.id === selectedTaskId) ?? null;
    }
    return data.tasks.items[0] ?? null;
  }, [data.tasks.items, selectedTaskId]);

  const displayedHousekeepingStatus =
    roomDraftId === activeRoomId ? housekeepingStatus : selectedRoom?.operations?.housekeeping_status ?? "Clean";
  const displayedRoomNotes = roomDraftId === activeRoomId ? roomNotes : selectedRoom?.operations?.notes ?? "";

  function selectRoom(roomId: number) {
    const room = data.rooms.items.find((item) => item.id === roomId);
    setSelectedRoomId(roomId);
    setRoomDraftId(roomId);
    setHousekeepingStatus(room?.operations?.housekeeping_status ?? "Clean");
    setRoomNotes(room?.operations?.notes ?? "");
  }

  async function saveRoomOperations() {
    if (!activeRoomId) return;
    try {
      await apiFetch(`operations/rooms/${activeRoomId}`, {
        method: "PUT",
        body: JSON.stringify({
          housekeeping_status: displayedHousekeepingStatus,
          notes: displayedRoomNotes || null,
        }),
      });
      toast.success("Room operational state updated.");
      setRoomDraftId(activeRoomId);
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update room operations.");
    }
  }

  async function createTask() {
    try {
      await apiFetch("operations/tasks", {
        method: "POST",
        body: JSON.stringify({
          room_id: taskDraft.room_id ? Number(taskDraft.room_id) : null,
          assigned_staff_id: taskDraft.assigned_staff_id ? Number(taskDraft.assigned_staff_id) : null,
          task_type: taskDraft.task_type,
          title: taskDraft.title,
          description: taskDraft.description || null,
          priority: taskDraft.priority,
          due_at: taskDraft.due_at || null,
        }),
      });
      toast.success("Task created.");
      setTaskDraft(emptyTaskDraft());
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create task.");
    }
  }

  async function updateTaskStatus(taskId: number, status: string) {
    try {
      await apiFetch(`operations/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success("Task updated.");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update task.");
    }
  }

  async function createApproval() {
    try {
      await apiFetch("approvals", {
        method: "POST",
        body: JSON.stringify({
          request_type: approvalDraft.request_type,
          resource_type: approvalDraft.resource_type,
          resource_id: approvalDraft.resource_id ? Number(approvalDraft.resource_id) : null,
          amount: approvalDraft.amount ? Number(approvalDraft.amount) : null,
          reason: approvalDraft.reason,
          payload: approvalDraft.payload || null,
        }),
      });
      toast.success("Approval request created.");
      setApprovalDraft(emptyApprovalDraft());
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create approval request.");
    }
  }

  async function reviewApproval(approvalId: number, status: "Approved" | "Rejected") {
    try {
      await apiFetch(`approvals/${approvalId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          review_note: status === "Approved" ? "Approved from operations inbox." : "Rejected from operations inbox.",
        }),
      });
      toast.success(`Approval ${status.toLowerCase()}.`);
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to review approval.");
    }
  }

  if (isLoading) {
    return <LoadingCard label="Loading operations workspace..." />;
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
        eyebrow="Operations"
        title="Housekeeping and maintenance"
        description="Run room turnover, maintenance tasks, and approval queues from one operational control board."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Dirty rooms</p>
          <p className="text-3xl font-semibold text-slate-950">{dirtyRooms.length}</p>
        </Card>
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Out of service</p>
          <p className="text-3xl font-semibold text-slate-950">{outOfServiceRooms.length}</p>
        </Card>
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Open tasks</p>
          <p className="text-3xl font-semibold text-slate-950">{openTasks.length}</p>
        </Card>
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">Pending approvals</p>
          <p className="text-3xl font-semibold text-slate-950">{pendingApprovals.length}</p>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Room lifecycle</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Update housekeeping status</h3>
          </div>
          <div className="grid gap-4">
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              value={activeRoomId ?? ""}
              onChange={(event) => selectRoom(Number(event.target.value))}
            >
              {data.rooms.items.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.room_number} - {room.room_type}
                </option>
              ))}
            </select>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Booking status</p>
                <div className="mt-2">
                  <StatusBadge value={selectedRoom?.status ?? "Available"} />
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Last cleaned</p>
                <p className="mt-2 font-semibold text-slate-950">
                  {selectedRoom?.operations?.last_cleaned_at
                    ? formatDate(selectedRoom.operations.last_cleaned_at, "dd MMM, HH:mm")
                    : "Not recorded"}
                </p>
              </div>
            </div>
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              value={displayedHousekeepingStatus}
              onChange={(event) => {
                setRoomDraftId(activeRoomId);
                setHousekeepingStatus(event.target.value);
              }}
            >
              {housekeepingStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <textarea
              className="min-h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
              value={displayedRoomNotes}
              onChange={(event) => {
                setRoomDraftId(activeRoomId);
                setRoomNotes(event.target.value);
              }}
              placeholder="Room turnover notes, minibar check, maintenance context, or inspection details"
            />
            <Button onClick={() => void saveRoomOperations()}>Save room operations</Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Task queue</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Create housekeeping or maintenance task</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              value={taskDraft.room_id}
              onChange={(event) => setTaskDraft((current) => ({ ...current, room_id: event.target.value }))}
            >
              <option value="">No room linked</option>
              {data.rooms.items.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.room_number} - {room.room_type}
                </option>
              ))}
            </select>
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              value={taskDraft.assigned_staff_id}
              onChange={(event) => setTaskDraft((current) => ({ ...current, assigned_staff_id: event.target.value }))}
            >
              <option value="">Unassigned</option>
              {data.staff.items.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} - {member.position}
                </option>
              ))}
            </select>
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              value={taskDraft.task_type}
              onChange={(event) => setTaskDraft((current) => ({ ...current, task_type: event.target.value }))}
            >
              {taskTypes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              value={taskDraft.priority}
              onChange={(event) => setTaskDraft((current) => ({ ...current, priority: event.target.value }))}
            >
              {taskPriorities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <input
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm md:col-span-2"
              value={taskDraft.title}
              onChange={(event) => setTaskDraft((current) => ({ ...current, title: event.target.value }))}
              placeholder="Task title"
            />
            <textarea
              className="min-h-24 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm md:col-span-2"
              value={taskDraft.description}
              onChange={(event) => setTaskDraft((current) => ({ ...current, description: event.target.value }))}
              placeholder="Describe the incident, room turnover requirement, or inspection expectation"
            />
            <input
              type="datetime-local"
              className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm md:col-span-2"
              value={taskDraft.due_at}
              onChange={(event) => setTaskDraft((current) => ({ ...current, due_at: event.target.value }))}
            />
          </div>
          <Button onClick={() => void createTask()}>Create task</Button>
        </Card>
      </div>

      <TableShell>
        <div className="border-b border-slate-200 px-6 py-4">
          <p className="text-sm font-semibold text-slate-950">Live task queue</p>
        </div>
        <Table>
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
            <tr>
              <th className="px-6 py-4">Task</th>
              <th className="px-6 py-4">Room</th>
              <th className="px-6 py-4">Owner</th>
              <th className="px-6 py-4">Priority</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data.tasks.items.map((task) => {
              const room = data.rooms.items.find((item) => item.id === task.room_id);
              const staff = data.staff.items.find((item) => item.id === task.assigned_staff_id);
              return (
                <tr key={task.id}>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-950">{task.title}</div>
                    <div className="text-xs text-slate-400">{task.description ?? task.task_type}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">{room ? room.room_number : "General"}</td>
                  <td className="px-6 py-4 text-slate-600">{staff ? staff.full_name : "Unassigned"}</td>
                  <td className="px-6 py-4">
                    <StatusBadge value={task.priority} />
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge value={task.status} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setSelectedTaskId(task.id)}>
                        Attachments
                      </Button>
                      {task.status !== "In Progress" ? (
                        <Button variant="secondary" onClick={() => void updateTaskStatus(task.id, "In Progress")}>
                          Start
                        </Button>
                      ) : null}
                      {task.status !== "Completed" ? (
                        <Button onClick={() => void updateTaskStatus(task.id, "Completed")}>Complete</Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <PaginationControls
          page={data.tasks.page}
          pageSize={data.tasks.page_size}
          total={data.tasks.total}
          onPageChange={setTaskPage}
        />
      </TableShell>

      <FileAssetsPanel
        ownerType="OperationTask"
        ownerId={activeTask?.id}
        category="task_photo"
        title={activeTask ? `Task photos for ${activeTask.title}` : "Task photos"}
        description="Upload maintenance photos, housekeeping proof images, or incident documentation for the selected task."
        emptyMessage="No photos have been uploaded for this task yet."
      />

      {hasAnyPermission(user, ["approvals.view", "approvals.review"]) ? (
        <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          <Card className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Approvals</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Create approval request</h3>
            </div>
            <div className="grid gap-4">
              <select
                className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                value={approvalDraft.request_type}
                onChange={(event) => setApprovalDraft((current) => ({ ...current, request_type: event.target.value }))}
              >
                {approvalTypes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <input
                className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                value={approvalDraft.resource_type}
                onChange={(event) => setApprovalDraft((current) => ({ ...current, resource_type: event.target.value }))}
                placeholder="Resource type"
              />
              <input
                className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                value={approvalDraft.resource_id}
                onChange={(event) => setApprovalDraft((current) => ({ ...current, resource_id: event.target.value }))}
                placeholder="Resource ID"
              />
              <input
                type="number"
                className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                value={approvalDraft.amount}
                onChange={(event) => setApprovalDraft((current) => ({ ...current, amount: event.target.value }))}
                placeholder="Amount"
              />
              <textarea
                className="min-h-24 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                value={approvalDraft.reason}
                onChange={(event) => setApprovalDraft((current) => ({ ...current, reason: event.target.value }))}
                placeholder="Why does this request need approval?"
              />
              <textarea
                className="min-h-20 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                value={approvalDraft.payload}
                onChange={(event) => setApprovalDraft((current) => ({ ...current, payload: event.target.value }))}
                placeholder='Optional JSON payload, e.g. {"discount_type":"VIP"}'
              />
            </div>
            <Button onClick={() => void createApproval()}>Submit approval</Button>
          </Card>

          <Card className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Approval inbox</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Refunds, discounts, and room blocks</h3>
            </div>
            <div className="grid gap-3">
              {data.approvals.map((approval) => (
                <div key={approval.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900">{approval.request_type}</p>
                      <p className="text-sm text-slate-500">
                        {approval.resource_type}
                        {approval.resource_id ? ` #${approval.resource_id}` : ""}
                        {approval.amount ? ` - ${formatCurrency(approval.amount)}` : ""}
                      </p>
                    </div>
                    <StatusBadge value={approval.status} />
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{approval.reason}</p>
                  {approval.review_note ? (
                    <p className="mt-2 text-xs text-slate-400">Review note: {approval.review_note}</p>
                  ) : null}
                  {hasPermission(user, "approvals.review") && approval.status === "Pending" ? (
                    <div className="mt-4 flex gap-2">
                      <Button onClick={() => void reviewApproval(approval.id, "Approved")}>Approve</Button>
                      <Button variant="danger" onClick={() => void reviewApproval(approval.id, "Rejected")}>
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
