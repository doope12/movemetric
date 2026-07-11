import { useMemo } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Users, ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import CoachLayout from "@/components/CoachLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCoachClients, getClientWorkouts, unlinkClient } from "@/lib/db";
import { toast } from "sonner";

export default function CoachClients() {
  const queryClient = useQueryClient();
  const rosterQuery = useQuery({ queryKey: ["coach-clients"], queryFn: getCoachClients });

  const workoutsQuery = useQuery({
    queryKey: ["coach-client-summaries", (rosterQuery.data ?? []).map((c) => c.client_id).join(",")],
    queryFn: async () => {
      const roster = rosterQuery.data ?? [];
      const entries = await Promise.all(
        roster.map(async (c) => ({ client_id: c.client_id, workouts: await getClientWorkouts(c.client_id) }))
      );
      return entries;
    },
    enabled: !!rosterQuery.data,
  });

  const unlinkMutation = useMutation({
    mutationFn: unlinkClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coach-clients"] });
      toast.success("Client unlinked");
    },
    onError: (err: any) => toast.error(err.message ?? "Could not unlink client"),
  });

  const clients = useMemo(() => {
    const roster = rosterQuery.data ?? [];
    const workoutData = workoutsQuery.data ?? [];
    return roster.map((c) => {
      const workouts = workoutData.find((w) => w.client_id === c.client_id)?.workouts ?? [];
      return {
        ...c,
        lastWorkout: workouts[0]?.created_at ?? null,
        avgFormScore: workouts.length > 0
          ? Math.round(workouts.reduce((s, w) => s + (w.form_score ?? 0), 0) / workouts.length)
          : null,
      };
    });
  }, [rosterQuery.data, workoutsQuery.data]);

  return (
    <CoachLayout>
      <div className="container px-4 py-6 pb-24 md:pb-8 max-w-3xl">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <h1 className="font-display text-3xl font-bold text-foreground">Manage Clients</h1>
          <p className="text-muted-foreground text-sm mt-1">Your linked athletes</p>
        </motion.div>

        <h2 className="font-display text-lg font-semibold text-foreground mb-4">Linked Clients</h2>
        {clients.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <Users className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No clients linked yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Accept a pending request from your dashboard to start coaching someone
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {clients.map((c) => (
              <div key={c.client_id} className="glass rounded-2xl p-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground truncate">{c.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    Linked {new Date(c.linked_at).toLocaleDateString()}
                    {c.lastWorkout && ` · Last workout ${new Date(c.lastWorkout).toLocaleDateString()}`}
                  </p>
                </div>
                {c.avgFormScore != null && (
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-muted-foreground">Avg Form</p>
                    <p className={`text-sm font-bold ${
                      c.avgFormScore >= 85 ? "text-success" : c.avgFormScore >= 65 ? "text-warning" : "text-destructive"
                    }`}>{c.avgFormScore}%</p>
                  </div>
                )}
                <Button variant="ghost" size="sm" onClick={() => unlinkMutation.mutate(c.client_id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
                <Link to={`/coach/client/${c.client_id}`}>
                  <Button variant="outline" size="sm">
                    View <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </CoachLayout>
  );
}