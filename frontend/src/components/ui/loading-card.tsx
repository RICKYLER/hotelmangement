import { Card } from "@/components/ui/card";


export function LoadingCard({ label = "Loading hotel data..." }: { label?: string }) {
  return (
    <Card className="flex min-h-40 items-center justify-center text-sm text-slate-500">
      {label}
    </Card>
  );
}
