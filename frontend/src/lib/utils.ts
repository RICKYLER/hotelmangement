import { clsx, type ClassValue } from "clsx";
import { format, parseISO } from "date-fns";
import { twMerge } from "tailwind-merge";


export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(value: string | Date, dateFormat = "dd MMM yyyy") {
  const parsed = typeof value === "string" ? parseISO(value) : value;
  return format(parsed, dateFormat);
}

export function titleFromPathname(pathname: string) {
  if (pathname === "/dashboard") return "Hotel performance";
  if (pathname.startsWith("/rooms")) return "Room inventory";
  if (pathname.startsWith("/guests")) return "Guest profiles";
  if (pathname.startsWith("/reservations")) return "Reservations";
  if (pathname.startsWith("/billing")) return "Billing & invoices";
  if (pathname.startsWith("/operations")) return "Operations control";
  if (pathname.startsWith("/night-audit")) return "Night audit";
  if (pathname.startsWith("/staff")) return "Staff operations";
  if (pathname.startsWith("/reports")) return "Reports & analytics";
  if (pathname.startsWith("/settings")) return "Hotel settings";
  if (pathname.startsWith("/access")) return "Access control";
  if (pathname.startsWith("/audit")) return "Audit history";
  return "Hotel management";
}
