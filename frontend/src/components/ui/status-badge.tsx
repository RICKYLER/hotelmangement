import { cn } from "@/lib/utils";


const styles: Record<string, string> = {
  Available: "bg-emerald-100 text-emerald-700",
  Occupied: "bg-amber-100 text-amber-700",
  Reserved: "bg-sky-100 text-sky-700",
  Maintenance: "bg-rose-100 text-rose-700",
  Paid: "bg-emerald-100 text-emerald-700",
  Unpaid: "bg-slate-100 text-slate-700",
  Partial: "bg-orange-100 text-orange-700",
  Pending: "bg-slate-100 text-slate-700",
  Confirmed: "bg-sky-100 text-sky-700",
  "Checked-in": "bg-emerald-100 text-emerald-700",
  "Checked-out": "bg-indigo-100 text-indigo-700",
  Cancelled: "bg-rose-100 text-rose-700",
  Active: "bg-emerald-100 text-emerald-700",
  "On Leave": "bg-amber-100 text-amber-700",
  Inactive: "bg-slate-100 text-slate-700",
  Dirty: "bg-amber-100 text-amber-700",
  Clean: "bg-emerald-100 text-emerald-700",
  Inspected: "bg-sky-100 text-sky-700",
  "Out of Service": "bg-rose-100 text-rose-700",
  Open: "bg-slate-100 text-slate-700",
  "In Progress": "bg-sky-100 text-sky-700",
  Blocked: "bg-rose-100 text-rose-700",
  Completed: "bg-emerald-100 text-emerald-700",
  Approved: "bg-emerald-100 text-emerald-700",
  Rejected: "bg-rose-100 text-rose-700",
  Info: "bg-sky-100 text-sky-700",
  Success: "bg-emerald-100 text-emerald-700",
  Warning: "bg-amber-100 text-amber-700",
  Critical: "bg-rose-100 text-rose-700",
  "Handed Over": "bg-indigo-100 text-indigo-700",
  Closed: "bg-slate-100 text-slate-700",
  "Needs Review": "bg-amber-100 text-amber-700",
  Queued: "bg-slate-100 text-slate-700",
  Sent: "bg-emerald-100 text-emerald-700",
  Failed: "bg-rose-100 text-rose-700",
  "Night Audit": "bg-fuchsia-100 text-fuchsia-700",
  Charge: "bg-slate-100 text-slate-700",
  Fee: "bg-amber-100 text-amber-700",
  Discount: "bg-indigo-100 text-indigo-700",
  Credit: "bg-emerald-100 text-emerald-700",
  Manual: "bg-slate-100 text-slate-700",
  Automatic: "bg-sky-100 text-sky-700",
  Cash: "bg-emerald-100 text-emerald-700",
  Card: "bg-sky-100 text-sky-700",
  Online: "bg-indigo-100 text-indigo-700",
  Refund: "bg-rose-100 text-rose-700",
};


export function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-xs font-semibold",
        styles[value] ?? "bg-slate-100 text-slate-700",
      )}
    >
      {value}
    </span>
  );
}
