import { Sidebar } from "./sidebar";
import { Header } from "./header";

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full bg-background dark text-foreground">
      <Sidebar />
      <div className="flex flex-col sm:gap-4 flex-1 overflow-hidden w-full">
        <Header />
        <main className="flex-1 flex flex-col p-4 md:p-6 overflow-auto relative">
          {children}
        </main>
      </div>
    </div>
  );
}
