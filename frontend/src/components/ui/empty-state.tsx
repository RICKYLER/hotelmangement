import { Card } from "@/components/ui/card";


export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="flex min-h-48 flex-col items-center justify-center gap-2 border-dashed text-center">
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <p className="max-w-md text-sm text-slate-500">{description}</p>
    </Card>
  );
}
