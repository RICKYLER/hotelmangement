"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { SummaryCard } from "@/components/dashboard/summary-card";
import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { PageHeader } from "@/components/shared/page-header";
import { Table, TableShell } from "@/components/shared/table-shell";
import { Card } from "@/components/ui/card";
import { ChartFrame } from "@/components/ui/chart-frame";
import { LoadingCard } from "@/components/ui/loading-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { DashboardPayload } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";


const pieColors = ["#0f766e", "#0f4c81", "#f59e0b", "#e11d48"];


export default function DashboardPage() {
  const { revisions } = useLiveUpdates();
  const { data, error, isLoading } = useResource<DashboardPayload>(
    {
      summary: {
        total_rooms: 0,
        available_rooms: 0,
        occupied_rooms: 0,
        reserved_rooms: 0,
        total_guests: 0,
        today_check_ins: 0,
        today_check_outs: 0,
        monthly_revenue: 0,
        open_tasks: 0,
        pending_approvals: 0,
      },
      booking_trend: [],
      recent_bookings: [],
      room_status_overview: [],
      notifications: [],
      task_snapshot: [],
    },
    () => apiFetch("reports/dashboard"),
    [revisions.dashboard],
  );

  if (isLoading) {
    return <LoadingCard label="Preparing your hotel dashboard..." />;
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
        eyebrow="Operations command center"
        title="Hotel dashboard"
        description="Track occupancy, arrivals, departures, and revenue in one live workspace for hotel leadership and front desk teams."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total rooms" value={String(data.summary.total_rooms)} accent="bg-sky-500" />
        <SummaryCard label="Available rooms" value={String(data.summary.available_rooms)} accent="bg-emerald-500" />
        <SummaryCard label="Occupied rooms" value={String(data.summary.occupied_rooms)} accent="bg-amber-500" />
        <SummaryCard label="Reserved rooms" value={String(data.summary.reserved_rooms)} accent="bg-indigo-500" />
        <SummaryCard label="Total guests" value={String(data.summary.total_guests)} accent="bg-slate-900" />
        <SummaryCard label="Today check-ins" value={String(data.summary.today_check_ins)} accent="bg-cyan-500" />
        <SummaryCard label="Today check-outs" value={String(data.summary.today_check_outs)} accent="bg-rose-500" />
        <SummaryCard label="Open tasks" value={String(data.summary.open_tasks)} accent="bg-violet-500" />
        <SummaryCard label="Pending approvals" value={String(data.summary.pending_approvals)} accent="bg-orange-500" />
        <SummaryCard
          label="Monthly revenue"
          value={formatCurrency(data.summary.monthly_revenue)}
          accent="bg-gradient-to-r from-amber-400 to-emerald-500"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card className="min-w-0 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Revenue & bookings</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Six-month performance trend</h3>
          </div>
          <ChartFrame className="h-80">
            {({ width, height }) => (
              <AreaChart width={width} height={height} data={data.booking_trend}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f4c81" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0f4c81" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#0f4c81" fill="url(#revenueFill)" strokeWidth={2} />
              </AreaChart>
            )}
          </ChartFrame>
        </Card>

        <Card className="min-w-0 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Room mix</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Status overview</h3>
          </div>
          <ChartFrame className="h-64">
            {({ width, height }) => (
              <PieChart width={width} height={height}>
                <Pie
                  data={data.room_status_overview}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  {data.room_status_overview.map((entry, index) => (
                    <Cell key={entry.status} fill={pieColors[index % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            )}
          </ChartFrame>
          <div className="grid gap-3">
            {data.room_status_overview.map((entry, index) => (
              <div key={entry.status} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: pieColors[index % pieColors.length] }}
                  />
                  <span className="text-sm text-slate-600">{entry.status}</span>
                </div>
                <span className="text-sm font-semibold text-slate-950">{entry.count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-6">
          <TableShell>
            <div className="border-b border-slate-200 px-6 py-4">
              <p className="text-sm font-semibold text-slate-950">Recent bookings</p>
            </div>
            <Table>
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.24em] text-slate-500">
                <tr>
                  <th className="px-6 py-4">Booking</th>
                  <th className="px-6 py-4">Guest</th>
                  <th className="px-6 py-4">Stay</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.recent_bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className="px-6 py-4 font-medium text-slate-950">{booking.booking_code}</td>
                    <td className="px-6 py-4 text-slate-600">
                      <div>{booking.guest_name}</div>
                      <div className="text-xs text-slate-400">Room {booking.room_number}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {formatDate(booking.check_in_date)} - {formatDate(booking.check_out_date)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge value={booking.booking_status} />
                    </td>
                    <td className="px-6 py-4 text-slate-950">{formatCurrency(booking.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableShell>
        </div>

        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Alerts</p>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">Front desk notifications</h3>
          </div>
          <div className="grid gap-3">
            {data.notifications.map((notification) => (
              <div key={notification.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">{notification.title}</p>
                <p className="mt-1 text-sm text-slate-500">{notification.description}</p>
              </div>
            ))}
            {data.notifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                No active alerts. Operations look stable right now.
              </div>
            ) : null}
          </div>
          <div className="grid gap-3 pt-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Operations pulse</p>
              <h4 className="mt-2 text-lg font-semibold text-slate-950">Task, approval, and turnover load</h4>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {data.task_snapshot.map((item) => (
                <div key={item.label} className="rounded-2xl bg-slate-950 p-4 text-white">
                  <p className="text-sm text-slate-300">{item.label}</p>
                  <p className="mt-2 text-2xl font-semibold">{item.count}</p>
                </div>
              ))}
              {data.task_snapshot.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500 sm:col-span-3">
                  No task snapshot data is available yet.
                </div>
              ) : null}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
