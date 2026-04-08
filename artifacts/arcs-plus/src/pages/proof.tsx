import { useState } from "react";
import { useGetTasks, getGetTasksQueryKey, useSubmitProof, TaskStatus } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldCheck, UploadCloud, AlertCircle, DollarSign, Users, Activity } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Proof() {
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [proofText, setProofText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [fundsUsed, setFundsUsed] = useState<string>("");
  const [peopleHelped, setPeopleHelped] = useState<string>("");
  const [workCompletion, setWorkCompletion] = useState<string>("");

  const { data: tasks, isLoading: isLoadingTasks } = useGetTasks(
    { status: TaskStatus.in_progress },
    { query: { queryKey: getGetTasksQueryKey() }}
  );

  const eligibleTasks = tasks?.filter(t => t.status === TaskStatus.assigned || t.status === TaskStatus.in_progress) || [];

  const submitProof = useSubmitProof();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = () => {
    if (!selectedTaskId || !proofText) return;

    const task = eligibleTasks.find(t => t.id === selectedTaskId);
    if (!task || !task.assignedNgoId) return;

    submitProof.mutate({
      data: {
        taskId: selectedTaskId,
        ngoId: task.assignedNgoId,
        proofText,
        imageUrl: imageUrl || null,
        fundsUsed: fundsUsed ? parseFloat(fundsUsed) : null,
        peopleHelped: peopleHelped ? parseInt(peopleHelped) : null,
        workCompletionPercentage: workCompletion ? parseFloat(workCompletion) : null,
      }
    }, {
      onSuccess: (result) => {
        toast({
          title: `Proof Submitted: ${result.proofStatus.toUpperCase()}`,
          description: result.message,
          variant: result.proofStatus === 'failed' ? 'destructive' : 'default'
        });
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey() });
        setSelectedTaskId("");
        setProofText("");
        setImageUrl("");
        setFundsUsed("");
        setPeopleHelped("");
        setWorkCompletion("");
      },
      onError: (err: any) => {
        toast({
          title: "Submission Failed",
          description: err.response?.data?.message || "Could not submit proof.",
          variant: "destructive"
        });
      }
    });
  };

  const selectedTask = eligibleTasks.find(t => t.id === selectedTaskId);

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Proof of Completion</h1>
        <p className="text-muted-foreground">Submit operational evidence for task verification and closure.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Verification Portal
          </CardTitle>
          <CardDescription>All submissions are reviewed by coordinators before verification is granted.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Target Task</Label>
            <Select value={selectedTaskId} onValueChange={setSelectedTaskId} disabled={isLoadingTasks}>
              <SelectTrigger data-testid="select-proof-task">
                <SelectValue placeholder={isLoadingTasks ? "Loading eligible tasks..." : "Select an active task"} />
              </SelectTrigger>
              <SelectContent>
                {eligibleTasks.length === 0 && <SelectItem value="none" disabled>No eligible tasks</SelectItem>}
                {eligibleTasks.map(task => (
                  <SelectItem key={task.id} value={task.id}>
                    <div className="flex justify-between w-full gap-4 items-center">
                      <span className="truncate">{task.title}</span>
                      <Badge variant="outline" className="text-[10px] ml-2">{task.assignedNgoName}</Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTask && (
            <Alert className="bg-muted/50">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Selected: {selectedTask.title}</AlertTitle>
              <AlertDescription className="text-xs mt-1 space-y-0.5">
                <div>Assigned to: <strong>{selectedTask.assignedNgoName}</strong> in <strong>{selectedTask.area}</strong></div>
                {(selectedTask.totalFundsAllocated ?? 0) > 0 && (
                  <div className="mt-1">
                    Funds allocated: <strong>₹{(selectedTask.totalFundsAllocated ?? 0).toLocaleString()}</strong>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>Operational Log / Proof Text</Label>
            <Textarea
              placeholder="Describe the completion steps, outcomes, and metrics..."
              className="min-h-[150px] resize-none font-mono text-sm"
              value={proofText}
              onChange={e => setProofText(e.target.value)}
              data-testid="input-proof-text"
            />
            <p className="text-xs text-muted-foreground">Provide sufficient detail for coordinators to validate the completion.</p>
          </div>

          <div className="space-y-2">
            <Label>Photographic Evidence URL (Optional)</Label>
            <div className="relative">
              <UploadCloud className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="https://..."
                className="pl-9"
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                data-testid="input-proof-url"
              />
            </div>
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-semibold mb-1">Fund Utilization Report</h3>
            <p className="text-xs text-muted-foreground mb-4">
              Report actual spending and impact for fund accountability verification.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5 text-muted-foreground" /> Funds Used (INR)
                </Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="e.g. 30000"
                  value={fundsUsed}
                  onChange={e => setFundsUsed(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-muted-foreground" /> People Helped
                </Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="e.g. 500"
                  value={peopleHelped}
                  onChange={e => setPeopleHelped(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-muted-foreground" /> Work Done (%)
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="e.g. 85"
                  value={workCompletion}
                  onChange={e => setWorkCompletion(e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              These values are used to calculate fund efficiency and update NGO trust scores. Suspicious ratios are auto-flagged.
            </p>
          </div>
        </CardContent>
        <CardFooter className="bg-muted/20 border-t px-6 py-4">
          <Button
            className="w-full"
            disabled={!selectedTaskId || !proofText || submitProof.isPending}
            onClick={handleSubmit}
            data-testid="btn-submit-proof"
          >
            {submitProof.isPending ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying Submission...</>
            ) : (
              <><ShieldCheck className="mr-2 h-4 w-4" /> Submit for Verification</>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
