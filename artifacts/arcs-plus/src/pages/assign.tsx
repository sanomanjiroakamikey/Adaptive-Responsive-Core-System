import { useState } from "react";
import { 
  useGetTasks, getGetTasksQueryKey, 
  useGetNgos, getGetNgosQueryKey, 
  useAssignTask,
  TaskStatus
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, UserIcon, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Assign() {
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [selectedNgoId, setSelectedNgoId] = useState<string>("");
  const [assignMethod, setAssignMethod] = useState<"smart" | "manual">("smart");

  // Only fetch pending tasks
  const { data: tasks, isLoading: isLoadingTasks } = useGetTasks(
    { status: TaskStatus.pending }, 
    { query: { queryKey: getGetTasksQueryKey({ status: TaskStatus.pending }) }}
  );
  
  const { data: ngos, isLoading: isLoadingNgos } = useGetNgos({ query: { queryKey: getGetNgosQueryKey() }});
  
  const assignTask = useAssignTask();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleAssign = () => {
    if (!selectedTaskId) return;

    const payload = {
      taskId: selectedTaskId,
      ...(assignMethod === "manual" && selectedNgoId ? { ngoId: selectedNgoId } : {})
    };

    assignTask.mutate({ data: payload }, {
      onSuccess: (result) => {
        toast({ 
          title: `Assignment Successful (${result.method})`, 
          description: `Task assigned to ${result.ngo.name}. Reason: ${result.reason}` 
        });
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetNgosQueryKey() });
        setSelectedTaskId("");
        setSelectedNgoId("");
      },
      onError: (err: any) => {
        toast({ 
          title: "Assignment Failed", 
          description: err.response?.data?.message || "Could not assign task.", 
          variant: "destructive" 
        });
      }
    });
  };

  const selectedTask = tasks?.find(t => t.id === selectedTaskId);
  const selectedNgo = ngos?.find(n => n.id === selectedNgoId);

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Assignment Command</h1>
        <p className="text-muted-foreground">Allocate pending tasks to available NGOs manually or via AI optimization.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>1. Select Task</CardTitle>
            <CardDescription>Choose a pending task from the backlog.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <Select value={selectedTaskId} onValueChange={setSelectedTaskId} disabled={isLoadingTasks}>
              <SelectTrigger data-testid="select-pending-task">
                <SelectValue placeholder={isLoadingTasks ? "Loading tasks..." : "Select a pending task"} />
              </SelectTrigger>
              <SelectContent>
                {tasks?.length === 0 && <SelectItem value="none" disabled>No pending tasks</SelectItem>}
                {tasks?.map(task => (
                  <SelectItem key={task.id} value={task.id}>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] w-12 justify-center">{task.priority}</Badge>
                      <span className="truncate max-w-[200px]">{task.title}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedTask && (
              <div className="mt-6 space-y-4 p-4 bg-muted/30 rounded-lg border">
                <div>
                  <div className="text-xs font-medium text-muted-foreground uppercase mb-1">Details</div>
                  <div className="font-medium">{selectedTask.title}</div>
                  <div className="text-sm text-muted-foreground mt-1">{selectedTask.description}</div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Area:</span> <span className="font-medium">{selectedTask.area}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Impact:</span> <span className="font-medium font-mono">{selectedTask.impactScore}</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>2. Execution Method</CardTitle>
            <CardDescription>Choose how this task should be assigned.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <Button 
                variant={assignMethod === "smart" ? "default" : "outline"} 
                className={`h-24 flex flex-col gap-2 ${assignMethod === 'smart' ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
                onClick={() => setAssignMethod("smart")}
                data-testid="btn-method-smart"
              >
                <Bot className="h-6 w-6" />
                <span>Smart Auto-Assign</span>
              </Button>
              <Button 
                variant={assignMethod === "manual" ? "default" : "outline"} 
                className={`h-24 flex flex-col gap-2 ${assignMethod === 'manual' ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
                onClick={() => setAssignMethod("manual")}
                data-testid="btn-method-manual"
              >
                <UserIcon className="h-6 w-6" />
                <span>Manual Override</span>
              </Button>
            </div>

            {assignMethod === "smart" ? (
              <Alert className="bg-primary/5 border-primary/20">
                <Bot className="h-4 w-4 text-primary" />
                <AlertTitle className="text-primary">AI Optimization Active</AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground mt-2">
                  The system will automatically evaluate NGO proximity, current operational load, historical success rates, and specialized capabilities to find the optimal assignment.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Select Target NGO</label>
                  <Select value={selectedNgoId} onValueChange={setSelectedNgoId} disabled={isLoadingNgos}>
                    <SelectTrigger data-testid="select-target-ngo">
                      <SelectValue placeholder={isLoadingNgos ? "Loading NGOs..." : "Choose organization"} />
                    </SelectTrigger>
                    <SelectContent>
                      {ngos?.map(ngo => (
                        <SelectItem key={ngo.id} value={ngo.id} disabled={!ngo.available}>
                          <div className="flex justify-between w-full pr-4 items-center min-w-[200px]">
                            <span>{ngo.name}</span>
                            {!ngo.available && <Badge variant="destructive" className="ml-2 text-[10px]">FULL</Badge>}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedNgo && (
                  <div className="p-3 bg-muted/30 rounded-lg border space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Capacity:</span>
                      <span className="font-mono">{selectedNgo.currentLoad} / {selectedNgo.capacity}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Performance:</span>
                      <span className="font-mono">{selectedNgo.performanceScore}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Region:</span>
                      <span>{selectedNgo.region}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
          <CardFooter className="pt-4 border-t bg-muted/10">
            <Button 
              className="w-full" 
              size="lg"
              disabled={!selectedTaskId || (assignMethod === "manual" && !selectedNgoId) || assignTask.isPending}
              onClick={handleAssign}
              data-testid="btn-execute-assignment"
            >
              {assignTask.isPending ? (
                <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Executing...</>
              ) : (
                <>Execute Assignment <ArrowRight className="ml-2 h-5 w-5" /></>
              )}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
