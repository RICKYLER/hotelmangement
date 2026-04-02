import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";


export function TableShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden p-0", className)}>
      <div className="overflow-x-auto">{children}</div>
    </Card>
  );
}


export function Table({
  children,
}: {
  children: React.ReactNode;
}) {
  return <table className="min-w-full divide-y divide-slate-200 text-left text-sm">{children}</table>;
}
