import { useState } from "react";
import { Link } from "wouter";
import { useGetTasks, getGetTasksQueryKey, useUpdateTask, TaskStatus, TaskPriority, GetTasksParams } from "@workspace/api-client-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PlusCircle, MapPin, AlertCircle, Building, Calendar, CheckSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export default function Tasks() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");

  const queryParams: GetTasksParams = {};
  if (statusFilter !== "all") queryParams.status = statusFilter as any;
  if (priorityFilter !== "all") queryParams.priority = priorityFilter as any;
  if (areaFilter !== "all") queryParams.area = areaFilter;

  const { data: tasks, isLoading } = useGetTasks(queryParams, { query: { queryKey: getGetTasksQueryKey(queryParams) }});
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateTask = useUpdateTask();

  const handleStatusChange = (taskId: string, newStatus: TaskStatus) => {
    updateTask.mutate({ taskId, data: { status: newStatus } }, {
      onSuccess: () => {
        toast({ title: "Task updated", description: "Task status has been updated successfully." });
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey() });
      },
      onError: () => {
        toast({ title: "Update failed", description: "Could not update task status.", variant: "destructive" });
      }
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'outline';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'failed': case 'delayed': return 'destructive';
      case 'in_progress': return 'secondary';
      default: return 'outline';
    }
  };

  // Get unique areas for filter
  const areas = Array.from(new Set(tasks?.map(t => t.area) || []));

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Task Board</h1>
          <p className="text-muted-foreground">Manage and track rehabilitation tasks.</p>
        </div>
        <Button asChild data-testid="btn-new-task">
          <Link href="/tasks/new">
            <PlusCircle className="mr-2 h-4 w-4" />
            New Task
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-card p-4 rounded-lg border shadow-sm">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger data-testid="filter-status">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {Object.values(TaskStatus).map(s => (
                <SelectItem key={s} value={s}>{s.replace('_', ' ').toUpperCase()}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Priority</label>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger data-testid="filter-priority">
              <SelectValue placeholder="All Priorities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              {Object.values(TaskPriority).map(p => (
                <SelectItem key={p} value={p}>{p.toUpperCase()}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Area</label>
          <Select value={areaFilter} onValueChange={setAreaFilter}>
            <SelectTrigger data-testid="filter-area">
              <SelectValue placeholder="All Areas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Areas</SelectItem>
              {areas.map(a => (
                <SelectItem key={a} value={a}>{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array(6).fill(0).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : tasks && tasks.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map(task => (
            <Card key={task.id} className="flex flex-col" data-testid={`task-card-${task.id}`}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start gap-2">
                  <Badge variant={getPriorityColor(task.priority)} className="uppercase text-[10px] font-mono">
                    {task.priority} Priority
                  </Badge>
                  <Badge variant={getStatusColor(task.status)} className="uppercase text-[10px] font-mono">
                    {task.status.replace('_', ' ')}
                  </Badge>
                </div>
                <CardTitle className="text-lg leading-tight mt-2">{task.title}</CardTitle>
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                  <MapPin className="h-3 w-3" /> {task.area}
                </div>
              </CardHeader>
              <CardContent className="flex-1 text-sm text-muted-foreground">
                <p className="line-clamp-2 mb-4">{task.description}</p>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center border-b pb-1">
                    <span className="flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Impact Score</span>
                    <span className="font-mono font-medium text-foreground">{task.impactScore}/100</span>
                  </div>
                  {task.assignedNgoName && (
                    <div className="flex justify-between items-center border-b pb-1">
                      <span className="flex items-center gap-1"><Building className="h-3 w-3" /> Assigned To</span>
                      <span className="font-medium text-foreground truncate max-w-[120px]">{task.assignedNgoName}</span>
                    </div>
                  )}
                  {task.dueDate && (
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Due Date</span>
                      <span className="font-mono text-foreground">{format(new Date(task.dueDate), 'MMM dd, yyyy')}</span>
                    </div>
                  )}
                </div>
              </CardContent>
              <CardFooter className="pt-0 bg-muted/20 border-t mt-auto p-4 flex gap-2">
                <Select 
                  value={task.status} 
                  onValueChange={(val) => handleStatusChange(task.id, val as TaskStatus)}
                  disabled={updateTask.isPending}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Update Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(TaskStatus).map(s => (
                      <SelectItem key={s} value={s} className="text-xs uppercase font-mono">{s.replace('_', ' ')}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-lg border border-dashed text-center">
          <CheckSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold">No tasks found</h3>
          <p className="text-muted-foreground text-sm mt-1 max-w-md">
            No tasks match your current filters. Clear filters or create a new task to get started.
          </p>
          <Button 
            variant="outline" 
            className="mt-4"
            onClick={() => { setStatusFilter("all"); setPriorityFilter("all"); setAreaFilter("all"); }}
          >
            Clear Filters
          </Button>
        </div>
      )}
    </div>
  );
}
