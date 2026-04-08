import { useState } from "react";
import {
  useGetFundDashboard, getGetFundDashboardQueryKey,
  useGetFundNgoComparison, getGetFundNgoComparisonQueryKey,
  useGetFlaggedTasks, getGetFlaggedTasksQueryKey,
  useGetNgos, getGetNgosQueryKey,
  useVerifyTask,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from "recharts";
import {
  DollarSign, AlertTriangle, ShieldCheck, Users, TrendingUp, TrendingDown,
  Flag, CheckCircle2, Clock, Search, Shield, XCircle, Eye
} from "lucide-react";
import { cn } from "@/lib/utils";

function formatINR(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount}`;
}

function ScoreBadge({ score, label, invert = false }: { score: number; label: string; invert?: boolean }) {
  const isGood = invert ? score < 30 : score >= 75;
  const isWarn = invert ? score >= 30 && score < 60 : score >= 40 && score < 75;
  return (
    <div className="flex flex-col items-end gap-0.5">
      <span className={cn(
        "text-xl font-bold font-mono",
        isGood ? "text-primary" : isWarn ? "text-yellow-500" : "text-destructive"
      )}>{score}</span>
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</span>
    </div>
  );
}

function VerificationBadge({ status }: { status: string | null | undefined }) {
  const s = status ?? "unverified";
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    verified: { label: "VERIFIED", variant: "default" },
    pending: { label: "PENDING", variant: "secondary" },
    flagged: { label: "FLAGGED", variant: "destructive" },
    unverified: { label: "UNVERIFIED", variant: "outline" },
  };
  const cfg = map[s] ?? map.unverified;
  return <Badge variant={cfg.variant} className="font-mono text-[10px]">{cfg.label}</Badge>;
}

export default function Funds() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: fundDashboard, isLoading: isLoadingDashboard } = useGetFundDashboard({
    query: { queryKey: getGetFundDashboardQueryKey() }
  });
  const { data: ngoComparison, isLoading: isLoadingComparison } = useGetFundNgoComparison({
    query: { queryKey: getGetFundNgoComparisonQueryKey() }
  });
  const { data: flaggedTasks, isLoading: isLoadingFlagged } = useGetFlaggedTasks({
    query: { queryKey: getGetFlaggedTasksQueryKey() }
  });
  const { data: ngos, isLoading: isLoadingNgos } = useGetNgos({
    query: { queryKey: getGetNgosQueryKey() }
  });

  const verifyTask = useVerifyTask();

  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [verifyStatus, setVerifyStatus] = useState<"verified" | "flagged">("verified");
  const [verifyNote, setVerifyNote] = useState("");

  const handleVerify = () => {
    if (!selectedTaskId) return;
    verifyTask.mutate({
      taskId: selectedTaskId,
      data: { verificationStatus: verifyStatus, verificationNote: verifyNote || null }
    }, {
      onSuccess: () => {
        toast({
          title: verifyStatus === "verified" ? "Task Verified" : "Task Flagged",
          description: verifyStatus === "verified"
            ? "Work has been verified. NGO trust score updated."
            : "Task flagged. NGO suspicion score increased. Alert generated.",
          variant: verifyStatus === "flagged" ? "destructive" : "default"
        });
        queryClient.invalidateQueries({ queryKey: getGetFundDashboardQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFlaggedTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetNgosQueryKey() });
        setVerifyDialogOpen(false);
        setSelectedTaskId("");
        setVerifyNote("");
      },
      onError: () => {
        toast({ title: "Verification failed", description: "Could not update task.", variant: "destructive" });
      }
    });
  };

  const chartData = ngoComparison?.map(n => ({
    name: n.name.split(" ").slice(0, 2).join(" "),
    "Funds Received": Math.round(n.fundsReceived / 1000),
    "Funds Used": Math.round(n.fundsUsed / 1000),
    "Efficiency": n.fundEfficiency,
    "Trust": n.trustScore,
  })) ?? [];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fund Monitoring</h1>
          <p className="text-muted-foreground">Track fund utilization, work verification, and NGO accountability.</p>
        </div>
        <Button onClick={() => setVerifyDialogOpen(true)} className="gap-2">
          <Eye className="h-4 w-4" /> Verify / Flag Task
        </Button>
      </div>

      {/* Summary KPI cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoadingDashboard ? Array(8).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full" />) : fundDashboard && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Funds Allocated</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono">{formatINR(fundDashboard.totalFundsAllocated)}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="text-primary font-medium">{formatINR(fundDashboard.totalFundsUsed)} used</span> — {fundDashboard.utilizationRate}% utilized
                </p>
                <Progress value={fundDashboard.utilizationRate} className="mt-2 h-1" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">People Helped</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono">{fundDashboard.totalPeopleHelped.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Avg cost: <span className="font-medium">{formatINR(fundDashboard.averageCostPerPerson)}</span> per person
                </p>
              </CardContent>
            </Card>
            <Card className="border-destructive/40">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-destructive">Flagged / Suspicious</CardTitle>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive font-mono">{fundDashboard.flaggedTasksCount}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Tasks flagged — <span className="text-destructive font-medium">{fundDashboard.suspiciousNgosCount} suspicious NGOs</span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Verification Status</CardTitle>
                <ShieldCheck className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary font-mono">{fundDashboard.verifiedTasksCount}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Verified — <span className="text-yellow-500 font-medium">{fundDashboard.pendingVerificationCount} pending</span> review
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Funds Remaining</CardTitle>
                <TrendingDown className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono">{formatINR(fundDashboard.totalFundsRemaining)}</div>
                <p className="text-xs text-muted-foreground mt-1">Unspent across all tasks</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">High Efficiency NGOs</CardTitle>
                <TrendingUp className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary font-mono">{fundDashboard.highEfficiencyNgos}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="text-destructive font-medium">{fundDashboard.lowEfficiencyNgos} low efficiency</span> NGOs
                </p>
              </CardContent>
            </Card>
            <Card className={fundDashboard.totalFundAlerts > 0 ? "border-yellow-500/40" : ""}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Fund Alerts</CardTitle>
                <Flag className="h-4 w-4 text-yellow-500" />
              </CardHeader>
              <CardContent>
                <div className={cn("text-2xl font-bold font-mono", fundDashboard.totalFundAlerts > 0 ? "text-yellow-500" : "text-muted-foreground")}>
                  {fundDashboard.totalFundAlerts}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Active fund-related alerts</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Fund Utilization</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className={cn(
                  "text-2xl font-bold font-mono",
                  fundDashboard.utilizationRate >= 70 ? "text-primary" : fundDashboard.utilizationRate >= 40 ? "text-yellow-500" : "text-destructive"
                )}>{fundDashboard.utilizationRate}%</div>
                <p className="text-xs text-muted-foreground mt-1">Of allocated funds deployed</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <Tabs defaultValue="ngo-performance" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="ngo-performance">NGO Performance</TabsTrigger>
          <TabsTrigger value="fund-chart">Fund vs Work Chart</TabsTrigger>
          <TabsTrigger value="flagged">Flagged Tasks</TabsTrigger>
        </TabsList>

        {/* NGO Performance Table */}
        <TabsContent value="ngo-performance">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" /> NGO Fund Performance Panel
              </CardTitle>
              <CardDescription>
                Trust scores, suspicion levels, and fund efficiency for each organization.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {isLoadingNgos ? (
                <div className="p-6 space-y-3">
                  {Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : ngos && ngos.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead>Organization</TableHead>
                        <TableHead className="text-right">Funds Received</TableHead>
                        <TableHead className="text-right">Funds Used</TableHead>
                        <TableHead className="text-right">Utilization</TableHead>
                        <TableHead className="text-right">Trust Score</TableHead>
                        <TableHead className="text-right">Suspicion</TableHead>
                        <TableHead className="text-right">Fund Efficiency</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ngos.map((ngo) => {
                        const utilization = ngo.totalFundsReceived > 0
                          ? Math.round((ngo.totalFundsUsed / ngo.totalFundsReceived) * 100)
                          : 0;
                        const isRisky = ngo.suspicionScore >= 40;
                        return (
                          <TableRow key={ngo.id} className={isRisky ? "bg-destructive/5" : ""}>
                            <TableCell>
                              <div className="font-medium">{ngo.name}</div>
                              <div className="text-xs text-muted-foreground">{ngo.specialization} · {ngo.region}</div>
                            </TableCell>
                            <TableCell className="text-right font-mono">{formatINR(ngo.totalFundsReceived)}</TableCell>
                            <TableCell className="text-right font-mono">{formatINR(ngo.totalFundsUsed)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <span className="font-mono text-sm">{utilization}%</span>
                                <Progress
                                  value={utilization}
                                  className="w-16 h-1.5"
                                />
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <ScoreBadge score={ngo.trustScore} label="trust" />
                            </TableCell>
                            <TableCell className="text-right">
                              <ScoreBadge score={ngo.suspicionScore} label="suspicion" invert />
                            </TableCell>
                            <TableCell className="text-right">
                              <ScoreBadge score={ngo.fundEfficiencyScore} label="efficiency" />
                            </TableCell>
                            <TableCell>
                              {ngo.suspicionScore >= 60 ? (
                                <Badge variant="destructive" className="font-mono text-[10px]">HIGH RISK</Badge>
                              ) : ngo.suspicionScore >= 30 ? (
                                <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30 font-mono text-[10px]">WATCHLIST</Badge>
                              ) : (
                                <Badge variant="outline" className="text-primary border-primary font-mono text-[10px]">TRUSTED</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="p-12 text-center text-muted-foreground">No NGO data available.</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Fund vs Work Chart */}
        <TabsContent value="fund-chart">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Funds Received vs Used (₹ thousands)</CardTitle>
                <CardDescription>Compares disbursed funds against actual spending per NGO.</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 min-h-[300px]">
                {isLoadingComparison ? <Skeleton className="h-full w-full" /> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 40 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                      <XAxis dataKey="name" className="text-xs" stroke="currentColor" angle={-25} textAnchor="end" interval={0} />
                      <YAxis className="text-xs font-mono" stroke="currentColor" allowDecimals={false} unit="K" />
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}
                        formatter={(v: number) => [`₹${v}K`, undefined]}
                      />
                      <Legend />
                      <Bar dataKey="Funds Received" fill="hsl(var(--primary))" radius={[4,4,0,0]} />
                      <Bar dataKey="Funds Used" fill="hsl(var(--chart-2))" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Trust vs Efficiency Scores</CardTitle>
                <CardDescription>Radar view of each NGO's accountability metrics.</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 min-h-[300px]">
                {isLoadingComparison ? <Skeleton className="h-full w-full" /> : ngoComparison && ngoComparison.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={ngoComparison.map(n => ({
                      subject: n.name.split(" ")[0],
                      Trust: n.trustScore,
                      Efficiency: n.fundEfficiency,
                      Safety: Math.max(0, 100 - n.suspicionScore),
                    }))}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="subject" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="hsl(var(--border))" tick={false} />
                      <Radar name="Trust" dataKey="Trust" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} />
                      <Radar name="Efficiency" dataKey="Efficiency" stroke="hsl(var(--chart-2))" fill="hsl(var(--chart-2))" fillOpacity={0.1} />
                      <Radar name="Safety" dataKey="Safety" stroke="hsl(var(--chart-3))" fill="hsl(var(--chart-3))" fillOpacity={0.1} />
                      <Legend />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground text-sm">No data</div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Flagged Tasks */}
        <TabsContent value="flagged">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-destructive" /> Flagged & At-Risk Tasks
              </CardTitle>
              <CardDescription>
                Tasks with suspicious fund-to-work ratios or explicit verification flags.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {isLoadingFlagged ? (
                <div className="p-6 space-y-3">
                  {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
                </div>
              ) : flaggedTasks && flaggedTasks.length > 0 ? (
                <div className="divide-y divide-border">
                  {flaggedTasks.map((task) => {
                    const fundsAllocated = task.totalFundsAllocated ?? 0;
                    const fundsUsed = task.fundsUsed ?? 0;
                    const workPct = task.workCompletionPercentage ?? 0;
                    return (
                      <div key={task.id} className="p-4 flex flex-col gap-3 hover:bg-muted/30 transition-colors">
                        <div className="flex flex-col sm:flex-row sm:items-start gap-3 justify-between">
                          <div className="flex flex-col gap-1 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-sm">{task.title}</span>
                              <VerificationBadge status={task.verificationStatus} />
                              <Badge variant={task.priority === "high" ? "destructive" : "secondary"} className="font-mono text-[10px]">
                                {task.priority?.toUpperCase()}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground">{task.area}</div>
                            {task.verificationNote && (
                              <div className="text-xs text-destructive bg-destructive/10 rounded px-2 py-1 mt-1">
                                {task.verificationNote}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-6 text-right shrink-0">
                            <div className="flex flex-col items-end">
                              <span className="text-lg font-bold font-mono">{formatINR(fundsAllocated)}</span>
                              <span className="text-[10px] text-muted-foreground uppercase">Allocated</span>
                            </div>
                            <div className="flex flex-col items-end">
                              <span className="text-lg font-bold font-mono text-yellow-500">{formatINR(fundsUsed)}</span>
                              <span className="text-[10px] text-muted-foreground uppercase">Used</span>
                            </div>
                            <div className="flex flex-col items-end">
                              <span className={cn("text-lg font-bold font-mono", workPct < 30 ? "text-destructive" : "text-primary")}>
                                {workPct.toFixed(0)}%
                              </span>
                              <span className="text-[10px] text-muted-foreground uppercase">Work Done</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-muted-foreground">Work completion vs funds spent</span>
                              <span>{workPct.toFixed(0)}% work / {fundsAllocated > 0 ? Math.round((fundsUsed / fundsAllocated) * 100) : 0}% funds</span>
                            </div>
                            <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                              <div
                                className="absolute top-0 left-0 h-full bg-yellow-500/70 rounded-full"
                                style={{ width: `${Math.min(100, fundsAllocated > 0 ? (fundsUsed / fundsAllocated) * 100 : 0)}%` }}
                              />
                              <div
                                className="absolute top-0 left-0 h-full bg-primary rounded-full opacity-80"
                                style={{ width: `${Math.min(100, workPct)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                  <CheckCircle2 className="h-10 w-10 text-primary" />
                  <p className="text-sm">No flagged tasks. All tasks have acceptable fund-to-work ratios.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Verify Dialog */}
      <Dialog open={verifyDialogOpen} onOpenChange={setVerifyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify or Flag Task</DialogTitle>
            <DialogDescription>
              Review submitted proof and mark the task as verified or flag it for suspicious activity.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Select Task</Label>
              <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a task to review..." />
                </SelectTrigger>
                <SelectContent>
                  {flaggedTasks?.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Verification Decision</Label>
              <Select value={verifyStatus} onValueChange={(v) => setVerifyStatus(v as "verified" | "flagged")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="verified">Mark as Verified</SelectItem>
                  <SelectItem value="flagged">Flag as Suspicious</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Verification Note (Optional)</Label>
              <Textarea
                placeholder="Add context for this decision..."
                value={verifyNote}
                onChange={e => setVerifyNote(e.target.value)}
                className="resize-none"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVerifyDialogOpen(false)}>Cancel</Button>
            <Button
              variant={verifyStatus === "flagged" ? "destructive" : "default"}
              disabled={!selectedTaskId || verifyTask.isPending}
              onClick={handleVerify}
            >
              {verifyTask.isPending ? "Processing..." : verifyStatus === "verified" ? "Confirm Verification" : "Flag Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
