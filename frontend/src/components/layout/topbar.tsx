"use client";

import { format } from "date-fns";
import {
  Bell,
  CalendarDays,
  LogOut,
  Search,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/providers/auth-provider";
import { useLiveUpdates } from "@/components/providers/live-updates-provider";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type { SearchGroupItem, SearchResponse } from "@/lib/types";
import { cn, formatDate, titleFromPathname } from "@/lib/utils";


function flattenResults(results: SearchResponse): Array<SearchGroupItem & { group: string }> {
  return [
    ...results.guests.map((item) => ({ ...item, group: "Guests" })),
    ...results.reservations.map((item) => ({ ...item, group: "Reservations" })),
    ...results.rooms.map((item) => ({ ...item, group: "Rooms" })),
    ...results.staff.map((item) => ({ ...item, group: "Staff" })),
  ];
}

export function Topbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { connected, notifications, unreadCount, markNotificationRead } = useLiveUpdates();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchResponse>({
    guests: [],
    reservations: [],
    rooms: [],
    staff: [],
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    async function runSearch() {
      if (!deferredSearch.trim()) {
        setResults({ guests: [], reservations: [], rooms: [], staff: [] });
        return;
      }
      const response = await fetch(`/api/proxy/search?q=${encodeURIComponent(deferredSearch.trim())}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        setResults({ guests: [], reservations: [], rooms: [], staff: [] });
        return;
      }
      setResults((await response.json()) as SearchResponse);
    }

    void runSearch();
  }, [deferredSearch]);

  const flattened = useMemo(() => flattenResults(results), [results]);

  return (
    <header className="relative flex flex-col gap-4 border-b border-slate-200/70 bg-white/80 px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">Live operations</p>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">{titleFromPathname(pathname)}</h2>
        </div>

        <div className="relative flex-1 xl:max-w-xl">
          <div className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
              placeholder="Search guests, reservations, rooms, or staff..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search ? (
              <button className="text-slate-400 transition hover:text-slate-600" onClick={() => setSearch("")}>
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {deferredSearch.trim() ? (
            <div className="absolute inset-x-0 top-14 z-20 rounded-3xl border border-slate-200 bg-white p-3 shadow-2xl">
              {flattened.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  No matching records found.
                </div>
              ) : (
                <div className="grid gap-2">
                  {flattened.map((item) => (
                    <Link
                      key={`${item.group}-${item.id}`}
                      href={item.href}
                      className="rounded-2xl border border-slate-200/70 bg-slate-50 px-4 py-3 transition hover:border-slate-300 hover:bg-white"
                      onClick={() => setSearch("")}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{item.label}</p>
                          <p className="mt-1 text-sm text-slate-500">{item.subtitle}</p>
                        </div>
                        <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-600">
                          {item.group}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <CalendarDays className="h-4 w-4" />
            <span>{format(new Date(), "EEEE, dd MMM yyyy")}</span>
          </div>
          <div
            className={cn(
              "flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm",
              connected
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-700",
            )}
          >
            {connected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            <span>{connected ? "Realtime live" : "Polling fallback"}</span>
          </div>
          <button
            className="relative flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-50"
            onClick={() => setNotificationsOpen((current) => !current)}
          >
            <Bell className="h-4 w-4" />
            <span>Notifications</span>
            {unreadCount > 0 ? (
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-slate-950 px-2 py-0.5 text-xs font-semibold text-white">
                {unreadCount}
              </span>
            ) : null}
          </button>
          <div className="hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm md:block">
            <p className="font-semibold text-slate-900">{user?.full_name}</p>
            <p className="text-slate-500">{user?.role}</p>
          </div>
          <Button variant="secondary" className="gap-2" onClick={() => void logout()}>
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </div>

      {notificationsOpen ? (
        <div className="absolute right-4 top-[calc(100%+12px)] z-30 w-full max-w-md rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:right-6 lg:right-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Inbox</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">Operational alerts</h3>
            </div>
            <button className="text-slate-400 transition hover:text-slate-600" onClick={() => setNotificationsOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid max-h-[28rem] gap-3 overflow-y-auto">
            {notifications.map((item) => (
              <button
                key={item.id}
                className={cn(
                  "rounded-2xl border px-4 py-4 text-left transition hover:border-slate-300",
                  item.read_at ? "border-slate-200 bg-slate-50" : "border-sky-200 bg-sky-50/60",
                )}
                onClick={() => void markNotificationRead(item.id)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-sm text-slate-600">{item.description}</p>
                    <p className="mt-2 text-xs text-slate-400">{formatDate(item.created_at, "dd MMM yyyy, HH:mm")}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge value={item.severity} />
                    {!item.read_at ? (
                      <span className="rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-white">
                        New
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            ))}
            {notifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                No active notifications right now.
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
