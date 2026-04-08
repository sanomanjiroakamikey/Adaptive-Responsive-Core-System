import { useState } from "react";
import { useGetNgos, getGetNgosQueryKey, useCreateNgo } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Building2, Plus, Mail, MapPin, CheckCircle, XCircle, Clock, Shield, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const createNgoSchema = z.object({
  name: z.string().min(2, "Name is required"),
  specialization: z.string().min(2, "Specialization is required"),
  capacity: z.coerce.number().min(1, "Capacity must be at least 1"),
  contactEmail: z.string().email("Valid email is required"),
  region: z.string().min(2, "Region is required"),
});

function formatINR(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount}`;
}

export default function Ngos() {
  const { data: ngos, isLoading } = useGetNgos({ query: { queryKey: getGetNgosQueryKey() }});
  const createNgo = useCreateNgo();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const form = useForm<z.infer<typeof createNgoSchema>>({
    resolver: zodResolver(createNgoSchema),
    defaultValues: {
      name: "",
      specialization: "",
      capacity: 10,
      contactEmail: "",
      region: "",
    },
  });

  const onSubmit = (data: z.infer<typeof createNgoSchema>) => {
    createNgo.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "NGO Registered", description: "Successfully added new NGO to the system." });
        queryClient.invalidateQueries({ queryKey: getGetNgosQueryKey() });
        setOpen(false);
        form.reset();
      },
      onError: () => {
        toast({ title: "Registration failed", description: "Could not add NGO.", variant: "destructive" });
      }
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">NGO Directory</h1>
          <p className="text-muted-foreground">Manage and monitor non-governmental organizations.</p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="btn-add-ngo">
              <Plus className="mr-2 h-4 w-4" /> Register NGO
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Register New NGO</DialogTitle>
              <DialogDescription>Add a new organization to the operational roster.</DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Global Relief Fund" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="specialization"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Specialization</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Infrastructure" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="capacity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Concurrent Task Capacity</FormLabel>
                        <FormControl>
                          <Input type="number" min={1} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Email</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="contact@ngo.org" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="region"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Operating Region</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., North Sector" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" disabled={createNgo.isPending}>
                    {createNgo.isPending ? "Registering..." : "Register Organization"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Operational Organizations</CardTitle>
          <CardDescription>Performance, capacity, and fund accountability for all registered entities.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : ngos && ngos.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="w-[220px]">Organization</TableHead>
                    <TableHead>Focus / Region</TableHead>
                    <TableHead>Load Status</TableHead>
                    <TableHead className="text-right">Funds</TableHead>
                    <TableHead className="text-right">Trust</TableHead>
                    <TableHead className="text-right">Performance</TableHead>
                    <TableHead className="text-right">Task History</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ngos.map((ngo) => {
                    const loadPercentage = ngo.capacity > 0 ? (ngo.currentLoad / ngo.capacity) * 100 : 0;
                    const isOverloaded = loadPercentage >= 100;
                    const isRisky = ngo.suspicionScore >= 40;

                    return (
                      <TableRow key={ngo.id} data-testid={`ngo-row-${ngo.id}`} className={isRisky ? "bg-destructive/5" : ""}>
                        <TableCell>
                          <div className="font-medium flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span>{ngo.name}</span>
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                            <Mail className="h-3 w-3" /> {ngo.contactEmail}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1 items-start">
                            <Badge variant="outline" className="text-[10px] uppercase">{ngo.specialization}</Badge>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {ngo.region}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1.5 max-w-[140px]">
                            <div className="flex justify-between text-xs">
                              <span>{ngo.currentLoad} / {ngo.capacity}</span>
                              <span className={isOverloaded ? "text-destructive font-bold" : "text-muted-foreground"}>
                                {Math.round(loadPercentage)}%
                              </span>
                            </div>
                            <Progress value={loadPercentage} className={isOverloaded ? "[&>div]:bg-destructive" : ""} />
                            {!ngo.available && <span className="text-[10px] text-destructive font-medium uppercase tracking-wider">At Capacity</span>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="font-mono text-sm font-semibold">{formatINR(ngo.totalFundsReceived)}</span>
                            <span className="text-[10px] text-muted-foreground">recv / <span className="text-yellow-500">{formatINR(ngo.totalFundsUsed)}</span> used</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end gap-0.5">
                            <div className="flex items-center gap-1">
                              <Shield className="h-3 w-3 text-muted-foreground" />
                              <span className={cn(
                                "text-sm font-bold font-mono",
                                ngo.trustScore >= 75 ? "text-primary" : ngo.trustScore >= 50 ? "text-yellow-500" : "text-destructive"
                              )}>{ngo.trustScore}</span>
                            </div>
                            {ngo.suspicionScore >= 30 && (
                              <Badge variant="destructive" className="text-[9px] font-mono">
                                SUSPICION {ngo.suspicionScore}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              <TrendingUp className="h-3 w-3 text-muted-foreground" />
                              <span className="text-lg font-bold font-mono tracking-tighter">{ngo.performanceScore}</span>
                            </div>
                            <span className="text-[10px] text-muted-foreground">Efficiency: {ngo.fundEfficiencyScore}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-3 text-xs">
                            <div className="flex flex-col items-center" title="Completed">
                              <CheckCircle className="h-4 w-4 text-primary mb-1" />
                              <span className="font-mono">{ngo.completedTasks}</span>
                            </div>
                            <div className="flex flex-col items-center" title="Delayed">
                              <Clock className="h-4 w-4 text-yellow-500 mb-1" />
                              <span className="font-mono">{ngo.delayedTasks}</span>
                            </div>
                            <div className="flex flex-col items-center" title="Failed">
                              <XCircle className="h-4 w-4 text-destructive mb-1" />
                              <span className="font-mono">{ngo.failedTasks}</span>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="p-12 text-center text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No NGOs registered in the system.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
