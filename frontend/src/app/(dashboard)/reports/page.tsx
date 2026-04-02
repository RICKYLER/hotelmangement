"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChartFrame } from "@/components/ui/chart-frame";
import { LoadingCard } from "@/components/ui/loading-card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { ReportsPayload } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";


export default function ReportsPage() {
  const { data, error, isLoading } = useResource<ReportsPayload>(
    {
      occupancy: [],
      revenue: [],
      top_room_types: [],
      guest_trends: [],
      forecast: [],
      metrics: {
        adr: 0,
        revpar: 0,
        cancellation_rate: 0,
        forecast_peak: 0,
      },
      department_revenue: [],
    },
    () => apiFetch("reports/analytics"),
    [],
  );

  function exportJson() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hotel-reports.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Reports & insights"
        description="Review occupancy, revenue, room-type demand, and guest activity trends with export-ready analytics."
      />

      <div className="flex justify-end">
        <Button variant="secondary" onClick={exportJson}>
          Export JSON
        </Button>
      </div>

      {isLoading ? (
        <LoadingCard label="Loading analytics..." />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-600">{error}</p>
        </Card>
      ) : (
        <div className="grid gap-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="space-y-2">
              <p className="text-sm text-slate-500">ADR</p>
              <p className="text-3xl font-semibold text-slate-950">{formatCurrency(data.metrics.adr)}</p>
              <p className="text-xs text-slate-400">Average daily rate for occupied room nights</p>
            </Card>
            <Card className="space-y-2">
              <p className="text-sm text-slate-500">RevPAR</p>
              <p className="text-3xl font-semibold text-slate-950">{formatCurrency(data.metrics.revpar)}</p>
              <p className="text-xs text-slate-400">Revenue per available room this month</p>
            </Card>
            <Card className="space-y-2">
              <p className="text-sm text-slate-500">Cancellation rate</p>
              <p className="text-3xl font-semibold text-slate-950">{data.metrics.cancellation_rate}%</p>
              <p className="text-xs text-slate-400">Share of reservations lost to cancellation</p>
            </Card>
            <Card className="space-y-2">
              <p className="text-sm text-slate-500">Forecast peak</p>
              <p className="text-3xl font-semibold text-slate-950">{data.metrics.forecast_peak}%</p>
              <p className="text-xs text-slate-400">Highest projected occupancy in the next seven days</p>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="min-w-0 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Occupancy</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Weekly occupancy rate</h3>
              </div>
              <ChartFrame className="h-80">
                {({ width, height }) => (
                  <LineChart width={width} height={height} data={data.occupancy}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" stroke="#64748b" />
                    <YAxis stroke="#64748b" />
                    <Tooltip />
                    <Line type="monotone" dataKey="occupancy_rate" stroke="#0f766e" strokeWidth={3} />
                  </LineChart>
                )}
              </ChartFrame>
            </Card>

            <Card className="min-w-0 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Revenue</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Weekly revenue performance</h3>
              </div>
              <ChartFrame className="h-80">
                {({ width, height }) => (
                  <BarChart width={width} height={height} data={data.revenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" stroke="#64748b" />
                    <YAxis stroke="#64748b" />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#0f4c81" radius={[12, 12, 0, 0]} />
                  </BarChart>
                )}
              </ChartFrame>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="min-w-0 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Forecast</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Seven-day occupancy outlook</h3>
              </div>
              <ChartFrame className="h-80">
                {({ width, height }) => (
                  <LineChart width={width} height={height} data={data.forecast}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" stroke="#64748b" />
                    <YAxis stroke="#64748b" />
                    <Tooltip />
                    <Line type="monotone" dataKey="occupancy_rate" stroke="#f59e0b" strokeWidth={3} />
                  </LineChart>
                )}
              </ChartFrame>
            </Card>

            <Card className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Department revenue</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Revenue by source</h3>
              </div>
              <div className="grid gap-3">
                {data.department_revenue.map((item) => (
                  <div key={item.department} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                    <span className="text-sm text-slate-600">{item.department}</span>
                    <span className="text-sm font-semibold text-slate-950">{formatCurrency(item.revenue)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Room demand</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Most booked room types</h3>
              </div>
              <div className="grid gap-3">
                {data.top_room_types.map((item) => (
                  <div key={item.room_type} className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-slate-900">{item.room_type}</p>
                      <span className="text-sm text-slate-500">{item.reservations} reservations</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Guest activity</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Guest arrival trend</h3>
              </div>
              <div className="grid gap-3">
                {data.guest_trends.map((item) => (
                  <div key={item.period} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                    <span className="text-sm text-slate-600">{item.period}</span>
                    <span className="text-sm font-semibold text-slate-950">{item.guests} arrivals</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
