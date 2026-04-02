import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { LiveUpdatesProvider } from "@/components/providers/live-updates-provider";


export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <LiveUpdatesProvider>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(250,204,21,0.14),_transparent_24%),linear-gradient(180deg,#f8fafc_0%,#f1f5f9_100%)]">
        <div className="mx-auto flex min-h-screen max-w-[1760px]">
          <Sidebar />
          <div className="flex min-h-screen flex-1 flex-col">
            <Topbar />
            <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
              <div className="space-y-6">{children}</div>
            </main>
          </div>
        </div>
      </div>
    </LiveUpdatesProvider>
  );
}
