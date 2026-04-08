import { 
  useGetDashboardSummary, getGetDashboardSummaryQueryKey,
  useGetCompletionChart, getGetCompletionChartQueryKey,
  useGetAreaStats, getGetAreaStatsQueryKey,
  useGetAlerts, getGetAlertsQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, AlertTriangle, CheckCircle2, AlertCircle, Building2, ListTodo, XCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from 'recharts';

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({ query: { queryKey: getGetDashboardSummaryQueryKey() }});
  const { data: chartData, isLoading: isLoadingChart } = useGetCompletionChart({ query: { queryKey: getGetCompletionChartQueryKey() }});
  const { data: areaStats, isLoading: isLoadingAreas } = useGetAreaStats({ query: { queryKey: getGetAreaStatsQueryKey() }});
  const { data: alerts, isLoading: isLoadingAlerts } = useGetAlerts({ query: { queryKey: getGetAlertsQueryKey() }});

  const activeAlerts = alerts?.filter(a => !a.resolved) || [];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
          <p className="text-muted-foreground">Real-time overview of rehabilitation efforts.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoadingSummary ? Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full" />) : summary && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
                <ListTodo className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-total-tasks">{summary.totalTasks}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="text-yellow-500 font-medium">{summary.pendingTasks} pending</span>, {summary.assignedTasks} assigned
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-completion-rate">{summary.overallCompletionRate.toFixed(1)}%</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="text-primary font-medium">{summary.completedTasks} completed</span> / {summary.totalTasks} total
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-destructive">Critical Alerts</CardTitle>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive" data-testid="stat-critical-alerts">{summary.criticalAlerts}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Out of {summary.totalAlerts} total active alerts
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active NGOs</CardTitle>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-active-ngos">{summary.activeNgos}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Out of {summary.totalNgos} registered organizations
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-7">
        <Card className="md:col-span-4 lg:col-span-5 flex flex-col">
          <CardHeader>
            <CardTitle>Task Completion Progress</CardTitle>
            <CardDescription>Tasks grouped by status over time or areas.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 min-h-[300px]">
            {isLoadingChart ? <Skeleton className="h-full w-full" /> : chartData && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                  <XAxis dataKey="label" className="text-xs font-mono" stroke="currentColor" />
                  <YAxis className="text-xs font-mono" stroke="currentColor" allowDecimals={false} />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}
                  />
                  <Legend />
                  <Bar dataKey="completed" name="Completed" stackId="a" fill="hsl(var(--primary))" radius={[0,0,4,4]} />
                  <Bar dataKey="pending" name="Pending/Assigned" stackId="a" fill="hsl(var(--chart-3))" />
                  <Bar dataKey="failed" name="Failed/Delayed" stackId="a" fill="hsl(var(--destructive))" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">No chart data available.</div>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-3 lg:col-span-2 flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-destructive" />
              Active System Alerts
            </CardTitle>
            <CardDescription>Real-time operational blockers.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto p-0">
            {isLoadingAlerts ? (
              <div className="p-6 space-y-4">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : activeAlerts.length > 0 ? (
              <div className="divide-y divide-border">
                {activeAlerts.map(alert => (
                  <div key={alert.id} className="p-4 flex flex-col gap-2 hover:bg-muted/50 transition-colors">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        <Badge variant={alert.severity === 'critical' || alert.severity === 'high' ? 'destructive' : 'secondary'} className="text-[10px] uppercase font-mono">
                          {alert.severity}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] uppercase font-mono">
                          {alert.type.replace('_', ' ')}
                        </Badge>
                      </div>
                    </div>
                    <div className="font-medium text-sm text-foreground">{alert.title}</div>
                    <div className="text-xs text-muted-foreground">{alert.message}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-muted-foreground gap-2">
                <CheckCircle2 className="h-8 w-8 text-primary" />
                <p className="text-sm">No active alerts.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Area Rehabilitation Status</CardTitle>
          <CardDescription>Zone-by-zone breakdown of rehabilitation progress.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingAreas ? <Skeleton className="h-64 w-full" /> : areaStats && areaStats.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Area Name</TableHead>
                  <TableHead className="text-right">Total Tasks</TableHead>
                  <TableHead className="text-right">Completed</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                  <TableHead className="text-right">NGOs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Progress</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {areaStats.map((stat) => (
                  <TableRow key={stat.area}>
                    <TableCell className="font-medium">{stat.area}</TableCell>
                    <TableCell className="text-right">{stat.totalTasks}</TableCell>
                    <TableCell className="text-right text-primary">{stat.completedTasks}</TableCell>
                    <TableCell className="text-right">{stat.pendingTasks}</TableCell>
                    <TableCell className="text-right">{stat.assignedNgos}</TableCell>
                    <TableCell>
                      {stat.isDeadZone ? (
                        <Badge variant="destructive" className="font-mono text-[10px]">DEAD ZONE</Badge>
                      ) : (
                        <Badge variant="outline" className="text-primary border-primary font-mono text-[10px]">ACTIVE</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {stat.completionRate.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-muted-foreground">No area data available.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
