import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Users, Activity, Target, Flag, ChevronRight, Check, X, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import CoachLayout from "@/components/CoachLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getCoachClients,
  getClientWorkouts,
  getCoachNotes,
  getPendingRequests,
  respondToRequest,
  WorkoutRow,
} from "@/lib/db";
import { useProfile } from "@/contexts/ProfileContext";
import { toast } from "sonner";

interface ClientInfo {
  client_id: string;
  full_name: string;
  linked_at: string;
  lastWorkout: WorkoutRow | null;
  totalWorkouts: number;
  avgFormScore: number | null;
}

function scoreColor(score: number | null): string {
  if (score == null) return "text-muted-foreground";
  return score >= 85 ? "text-success" : score >= 65 ? "text-warning" : "text-destructive";
}

export default function CoachDashboard() {
  const { profile } = useProfile();
  const queryClient = useQueryClient();
  const [sortBy, setSortBy] = useState<"name" | "score" | "recent">("recent");

  const rosterQuery = useQuery({ queryKey: ["coach-clients"], queryFn: getCoachClients });
  const requestsQuery = useQuery({ queryKey: ["coach-requests"], queryFn: getPendingRequests });

  const respondMutation = useMutation({
    mutationFn: ({ linkId, accept }: { linkId: string; accept: boolean }) =>
      respondToRequest(linkId, accept),
    onSuccess: (_, { accept }) => {
      queryClient.invalidateQueries({ queryKey: ["coach-requests"] });
      queryClient.invalidateQueries({ queryKey: ["coach-clients"] });
      toast.success(accept ? "Request accepted" : "Request declined");
    },
    onError: (err: any) => toast.error(err.message ?? "Something went wrong"),
  });

  const clientWorkoutsQuery = useQuery({
    queryKey: ["coach-client-workouts", (rosterQuery.data ?? []).map((c) => c.client_id).join(",")],
    queryFn: async () => {
      const roster = rosterQuery.data ?? [];
      const entries = await Promise.all(
        roster.map(async (c) => ({
          client_id: c.client_id,
          workouts: await getClientWorkouts(c.client_id),
          notes: await getCoachNotes(c.client_id),
        }))
      );
      return entries;
    },
    enabled: !!rosterQuery.data,
  });

  const { clients, workoutsThisWeek, avgFormScore, flaggedNotes, recentWorkouts } = useMemo(() => {
    const roster = rosterQuery.data ?? [];
    const workoutData = clientWorkoutsQuery.data ?? [];
    const weekAgo = Date.now() - 7 * 86400000;
    let weekCount = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    let flagged = 0;
    const allRecent: (WorkoutRow & { client_id: string; client_name: string })[] = [];

    const infos: ClientInfo[] = roster.map((c) => {
      const entry = workoutData.find((w) => w.client_id === c.client_id);
      const workouts = entry?.workouts ?? [];
      weekCount += workouts.filter((w) => new Date(w.created_at).getTime() >= weekAgo).length;
      for (const w of workouts) {
        scoreSum += w.form_score ?? 0;
        scoreCount += 1;
      }
      flagged += (entry?.notes ?? []).filter((n) => n.flagged).length;
      allRecent.push(...workouts.slice(0, 10).map((w) => ({ ...w, client_id: c.client_id, client_name: c.full_name })));
      return {
        client_id: c.client_id,
        full_name: c.full_name,
        linked_at: c.linked_at,
        lastWorkout: workouts[0] ?? null,
        totalWorkouts: workouts.length,
        avgFormScore: workouts.length > 0
          ? Math.round(workouts.reduce((s, w) => s + (w.form_score ?? 0), 0) / workouts.length)
          : null,
      };
    });

    allRecent.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return {
      clients: infos,
      workoutsThisWeek: weekCount,
      avgFormScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
      flaggedNotes: flagged,
      recentWorkouts: allRecent.slice(0, 20),
    };
  }, [rosterQuery.data, clientWorkoutsQuery.data]);

  const sortedClients = [...clients].sort((a, b) => {
    if (sortBy === "score") return (a.avgFormScore ?? -1) - (b.avgFormScore ?? -1);
    if (sortBy === "recent") {
      const aDate = a.lastWorkout?.created_at ?? "";
      const bDate = b.lastWorkout?.created_at ?? "";
      return bDate.localeCompare(aDate);
    }
    return a.full_name.localeCompare(b.full_name);
  });

  const overviewCards = [
    { icon: Users, label: "Total Clients", value: String(clients.length), color: "text-primary" },
    { icon: Activity, label: "Workouts This Week", value: String(workoutsThisWeek), color: "text-primary" },
    { icon: Target, label: "Avg Form Score", value: avgFormScore != null ? `${avgFormScore}%` : "—", color: scoreColor(avgFormScore) },
    { icon: Flag, label: "Flagged Notes", value: String(flaggedNotes), color: flaggedNotes > 0 ? "text-warning" : "text-success" },
  ];

  const requests = requestsQuery.data ?? [];

  return (
    <CoachLayout>
      <div className="container px-4 py-6 pb-24 md:pb-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="font-display text-3xl font-bold text-foreground">Welcome back, {profile.full_name}</h1>
          <p className="text-muted-foreground text-sm mt-1">Every client's training, form scores, and progress — live</p>
        </motion.div>

        {/* Overview cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {overviewCards.map((card, i) => (
            <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 + i * 0.05 }}
              className="glass rounded-2xl p-5">
              <card.icon className={`h-5 w-5 ${card.color} mb-2`} />
              <p className={`font-display text-3xl font-bold ${card.label === "Total Clients" || card.label === "Workouts This Week" ? "text-foreground" : card.color}`}>{card.value}</p>
              <p className="text-xs text-muted-foreground">{card.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Pending requests */}
        {requests.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="glass rounded-2xl p-5 mb-6 border border-primary/20 bg-primary/5">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-4 w-4 text-primary" />
              <p className="text-xs font-bold text-primary uppercase tracking-wider">
                Pending Requests ({requests.length})
              </p>
            </div>
            <div className="space-y-2">
              {requests.map((r) => (
                <div key={r.linkId} className="flex items-center gap-3 bg-card rounded-xl px-4 py-3 border border-border">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{r.user.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      Requested {new Date(r.requested_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-destructive/30 text-destructive hover:bg-destructive/10"
                    onClick={() => respondMutation.mutate({ linkId: r.linkId, accept: false })}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    className="gradient-primary text-primary-foreground"
                    onClick={() => respondMutation.mutate({ linkId: r.linkId, accept: true })}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Client roster */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-foreground">Client Roster</h2>
              <div className="flex gap-1">
                {(["recent", "name", "score"] as const).map((s) => (
                  <Button key={s} variant={sortBy === s ? "default" : "ghost"} size="sm"
                    onClick={() => setSortBy(s)} className="text-xs capitalize">
                    {s === "score" ? "Form Score" : s}
                  </Button>
                ))}
              </div>
            </div>

            {sortedClients.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center">
                <Users className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No clients linked yet</p>
                <p className="text-xs text-muted-foreground mt-1">Accept a pending request above, or wait for athletes to find you in the coach directory</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedClients.map((client) => (
                  <Link
                    key={client.client_id}
                    to={`/coach/client/${client.client_id}`}
                    className="glass rounded-2xl p-5 flex items-center gap-4 hover:shadow-glow transition-all group border border-border/50"
                  >
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 ${
                      client.avgFormScore == null ? "bg-muted" :
                      client.avgFormScore >= 85 ? "bg-success" :
                      client.avgFormScore >= 65 ? "bg-warning" : "bg-destructive"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-foreground truncate">{client.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {client.totalWorkouts} workouts
                        {client.lastWorkout && ` · Last: ${new Date(client.lastWorkout.created_at).toLocaleDateString()}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      {client.lastWorkout?.balance_index != null && (
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Balance</p>
                          <p className={`text-sm font-bold ${
                            client.lastWorkout.balance_index < 10 ? "text-success" :
                            client.lastWorkout.balance_index < 20 ? "text-warning" : "text-destructive"
                          }`}>{client.lastWorkout.balance_index.toFixed(1)}%</p>
                        </div>
                      )}
                      {client.avgFormScore != null && (
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Form</p>
                          <p className={`text-sm font-bold ${scoreColor(client.avgFormScore)}`}>{client.avgFormScore}%</p>
                        </div>
                      )}
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </motion.div>

          {/* Workout feed */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-foreground">Workout Feed</h2>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              {recentWorkouts.length === 0 ? (
                <div className="p-6 text-center">
                  <Activity className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No workouts yet</p>
                </div>
              ) : (
                <div className="divide-y divide-border/50 max-h-[600px] overflow-y-auto">
                  {recentWorkouts.map((w) => (
                    <Link
                      key={w.id}
                      to={`/coach/client/${w.client_id}`}
                      className="p-4 flex items-start gap-3 hover:bg-muted/20 transition-colors"
                    >
                      <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                        (w.form_score ?? 0) >= 85 ? "bg-success" : (w.form_score ?? 0) >= 65 ? "bg-warning" : "bg-destructive"
                      }`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{w.client_name}</p>
                        <p className="text-xs text-muted-foreground">{w.exercise_name} · {w.reps} reps · {w.calories} kcal</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(w.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`text-sm font-bold ${scoreColor(w.form_score)}`}>{w.form_score}%</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </CoachLayout>
  );
}