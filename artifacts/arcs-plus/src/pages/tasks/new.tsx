import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useCreateTask, useGenerateTasks, CreateTaskBodyPriority, GenerateTasksBodyDamageLevel } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Sparkles, PlusCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const createTaskSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  area: z.string().min(2, "Area is required"),
  priority: z.enum(["high", "medium", "low"]),
  impactScore: z.number().min(1).max(100),
  dueDate: z.string().optional().or(z.literal("")),
});

const generateTasksSchema = z.object({
  areaName: z.string().min(2, "Area name is required"),
  population: z.coerce.number().min(1, "Population must be at least 1"),
  damageLevel: z.enum(["critical", "severe", "moderate", "minor"]),
});

export default function NewTask() {
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const createTask = useCreateTask();
  const generateTasks = useGenerateTasks();

  const createForm = useForm<z.infer<typeof createTaskSchema>>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: "",
      description: "",
      area: "",
      priority: "medium",
      impactScore: 50,
      dueDate: "",
    },
  });

  const generateForm = useForm<z.infer<typeof generateTasksSchema>>({
    resolver: zodResolver(generateTasksSchema),
    defaultValues: {
      areaName: "",
      population: 0,
      damageLevel: "severe",
    },
  });

  const onSubmitCreate = (data: z.infer<typeof createTaskSchema>) => {
    createTask.mutate({ 
      data: {
        ...data,
        dueDate: data.dueDate || null
      } as any
    }, {
      onSuccess: () => {
        toast({ title: "Task created", description: "The task has been successfully created." });
        queryClient.invalidateQueries();
        setLocation("/tasks");
      },
      onError: (err) => {
        toast({ title: "Error", description: "Failed to create task.", variant: "destructive" });
      }
    });
  };

  const onSubmitGenerate = (data: z.infer<typeof generateTasksSchema>) => {
    generateTasks.mutate({ data: data as any }, {
      onSuccess: (generatedTasks) => {
        toast({ 
          title: "Tasks Generated", 
          description: `Successfully generated ${generatedTasks.length} tasks for ${data.areaName}.` 
        });
        queryClient.invalidateQueries();
        setLocation("/tasks");
      },
      onError: (err) => {
        toast({ title: "Generation failed", description: "Could not generate tasks.", variant: "destructive" });
      }
    });
  };

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Create Tasks</h1>
        <p className="text-muted-foreground">Add new rehabilitation tasks manually or use AI to generate them based on area damage.</p>
      </div>

      <Tabs defaultValue="manual" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="manual" data-testid="tab-manual">Manual Entry</TabsTrigger>
          <TabsTrigger value="ai" data-testid="tab-ai" className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> AI Generation
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="manual">
          <Card>
            <CardHeader>
              <CardTitle>Manual Task Creation</CardTitle>
              <CardDescription>Enter exact details for a specific rehabilitation requirement.</CardDescription>
            </CardHeader>
            <Form {...createForm}>
              <form onSubmit={createForm.handleSubmit(onSubmitCreate)}>
                <CardContent className="space-y-4">
                  <FormField
                    control={createForm.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Task Title</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Rebuild Main Water Supply Line" {...field} data-testid="input-task-title" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={createForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Detailed description of the required work..." className="resize-none h-24" {...field} data-testid="input-task-desc" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={createForm.control}
                      name="area"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Affected Area</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., District 4 North" {...field} data-testid="input-task-area" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={createForm.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority Level</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-task-priority">
                                <SelectValue placeholder="Select priority" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Object.values(CreateTaskBodyPriority).map(p => (
                                <SelectItem key={p} value={p}>{p.toUpperCase()}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={createForm.control}
                      name="impactScore"
                      render={({ field: { value, onChange } }) => (
                        <FormItem>
                          <FormLabel>Impact Score (1-100)</FormLabel>
                          <FormControl>
                            <div className="flex items-center gap-4">
                              <Slider
                                min={1}
                                max={100}
                                step={1}
                                value={[value]}
                                onValueChange={(vals) => onChange(vals[0])}
                                className="flex-1"
                              />
                              <span className="font-mono font-medium w-8 text-right">{value}</span>
                            </div>
                          </FormControl>
                          <FormDescription>Higher scores indicate broader civilian impact.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={createForm.control}
                      name="dueDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Due Date (Optional)</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} data-testid="input-task-due" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
                <CardFooter className="bg-muted/20 border-t px-6 py-4">
                  <Button type="submit" disabled={createTask.isPending} data-testid="btn-submit-task" className="w-full sm:w-auto">
                    {createTask.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Create Task
                  </Button>
                </CardFooter>
              </form>
            </Form>
          </Card>
        </TabsContent>

        <TabsContent value="ai">
          <Card className="border-primary/20 shadow-[0_0_15px_rgba(var(--primary),0.1)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <Sparkles className="h-5 w-5" /> Area Assessment Generation
              </CardTitle>
              <CardDescription>
                Input high-level area data and let the AI system generate a comprehensive list of required rehabilitation tasks automatically prioritizing critical infrastructure.
              </CardDescription>
            </CardHeader>
            <Form {...generateForm}>
              <form onSubmit={generateForm.handleSubmit(onSubmitGenerate)}>
                <CardContent className="space-y-4">
                  <FormField
                    control={generateForm.control}
                    name="areaName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Area Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Coastal Region Sector B" {...field} data-testid="input-gen-area" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={generateForm.control}
                      name="population"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Affected Population</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="Estimated civilian count" {...field} data-testid="input-gen-pop" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={generateForm.control}
                      name="damageLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assessed Damage Level</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-gen-damage">
                                <SelectValue placeholder="Select damage level" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Object.values(GenerateTasksBodyDamageLevel).map(d => (
                                <SelectItem key={d} value={d}>{d.toUpperCase()}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
                <CardFooter className="bg-primary/5 border-t border-primary/10 px-6 py-4">
                  <Button type="submit" disabled={generateTasks.isPending} data-testid="btn-submit-gen" className="w-full sm:w-auto">
                    {generateTasks.isPending ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing Assessment...</>
                    ) : (
                      <><Sparkles className="mr-2 h-4 w-4" /> Generate Task Manifesto</>
                    )}
                  </Button>
                </CardFooter>
              </form>
            </Form>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
