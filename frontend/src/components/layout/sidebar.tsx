"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BedDouble,
  Building2,
  CalendarRange,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  Fingerprint,
  KeyRound,
  LayoutDashboard,
  MoonStar,
  ScrollText,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";

import { useAuth } from "@/components/providers/auth-provider";
import { hasAnyPermission } from "@/lib/access";
import { cn } from "@/lib/utils";


const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permissions: ["dashboard.view"] },
  { href: "/rooms", label: "Rooms", icon: BedDouble, permissions: ["rooms.view"] },
  { href: "/guests", label: "Guests", icon: Users, permissions: ["guests.view"] },
  { href: "/reservations", label: "Reservations", icon: CalendarRange, permissions: ["reservations.view"] },
  { href: "/billing", label: "Billing", icon: CreditCard, permissions: ["billing.view"] },
  { href: "/operations", label: "Operations", icon: ClipboardList, permissions: ["tasks.view", "approvals.view"] },
  { href: "/night-audit", label: "Night Audit", icon: MoonStar, permissions: ["nightaudit.view"] },
  { href: "/staff", label: "Staff", icon: ShieldCheck, permissions: ["staff.view"] },
  { href: "/reports", label: "Reports", icon: ChartNoAxesCombined, permissions: ["reports.view"] },
  { href: "/settings", label: "Settings", icon: Settings2, permissions: ["settings.view"] },
  { href: "/access", label: "Access", icon: KeyRound, permissions: ["users.manage"] },
  { href: "/audit", label: "Audit", icon: ScrollText, permissions: ["audit.view"] },
];


export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <aside className="sticky top-0 hidden h-screen w-72 shrink-0 border-r border-white/60 bg-[#07111f] px-5 py-6 text-slate-100 lg:flex lg:flex-col">
      <div className="flex items-center gap-3 rounded-3xl bg-white/5 px-4 py-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-emerald-300 text-slate-950">
          <Building2 className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Harbor Light</p>
          <p className="text-lg font-semibold text-white">Operations Cloud</p>
        </div>
      </div>

      <nav className="mt-8 flex flex-1 flex-col gap-2">
        {navItems
          .filter((item) => hasAnyPermission(user, item.permissions))
          .map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition",
                  active ? "bg-white text-slate-950 shadow-lg" : "text-slate-300 hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
      </nav>

      <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Coverage</p>
        <p className="mt-2 text-sm text-slate-200">Front desk, finance, housekeeping, approvals, and audit in one control panel.</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
          <Fingerprint className="h-3.5 w-3.5" />
          <span>{user?.permissions?.length ?? 0} active permissions</span>
        </div>
      </div>
    </aside>
  );
}
