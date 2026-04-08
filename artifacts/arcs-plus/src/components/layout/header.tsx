import { MobileSidebar } from "./sidebar";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";

export function Header() {
  const { data: health, isLoading } = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() }});

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6">
      <MobileSidebar />
      <div className="w-full flex-1">
        <h1 className="text-lg font-semibold tracking-tight hidden md:block text-card-foreground">Adaptive Rehabilitation Contract System</h1>
      </div>
      <div className="flex items-center gap-4">
        {isLoading ? (
          <div className="h-2 w-2 rounded-full bg-muted animate-pulse" />
        ) : (
          <Badge variant={health?.status === 'ok' ? 'default' : 'destructive'} className="font-mono text-xs">
            {health?.status === 'ok' ? 'SYS: ONLINE' : 'SYS: ERROR'}
          </Badge>
        )}
      </div>
    </header>
  );
}
