import { useState } from "react";
import { motion } from "framer-motion";
import { Users, Clock, MessageSquare, Dumbbell, Flag, UserCheck } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import {
  getCoachDirectory,
  requestCoach,
  getMyCoachLink,
  getPlans,
  getCoachNotes,
} from "@/lib/db";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

function initials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "C"
  );
}

export default function MyCoach() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [requestingId, setRequestingId] = useState<string | null>(null);

  const linkQuery = useQuery({
    queryKey: ["my-coach-link", user?.id],
    queryFn: getMyCoachLink,
    enabled: !!user,
  });

  const directoryQuery = useQuery({
    queryKey: ["coach-directory"],
    queryFn: getCoachDirectory,
    enabled: !!user && !linkQuery.data,
  });

  const link = linkQuery.data;

  const notesQuery = useQuery({
    queryKey: ["coach-notes-mine", link?.coach.id, user?.id],
    queryFn: () => getCoachNotes(user!.id),
    enabled: !!user && link?.status === "accepted",
  });

  const plansQuery = useQuery({
    queryKey: ["coach-plans-mine", link?.coach.id, user?.id],
    queryFn: () => getPlans(user!.id),
    enabled: !!user && link?.status === "accepted",
  });

  const requestMutation = useMutation({
    mutationFn: requestCoach,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-coach-link", user?.id] });
      toast.success("Request sent");
    },
    onError: (err: any) => toast.error(err.message ?? "Could not send request"),
    onSettled: () => setRequestingId(null),
  });

  function handleRequest(coachId: string) {
    setRequestingId(coachId);
    requestMutation.mutate(coachId);
  }

  return (
    <Layout>
      <div className="container px-4 py-8 pb-24 md:pb-8 max-w-md">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">Coaching</p>
          <h1 className="font-display text-3xl font-bold text-foreground">Your Coach</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Connect with a real coach for personalized plans and feedback.
          </p>
        </motion.div>

        {!link && (
          <>
            <h2 className="font-display text-lg font-semibold text-foreground mb-4">Browse Coaches</h2>
            {directoryQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading coaches...</p>
            ) : (directoryQuery.data ?? []).length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center">
                <Users className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No coaches have signed up yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {(directoryQuery.data ?? []).map((c) => (
                  <div key={c.id} className="glass rounded-2xl p-5 flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full gradient-primary flex items-center justify-center flex-shrink-0">
                      <span className="font-display text-sm font-bold text-primary-foreground">
                        {initials(c.full_name)}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-foreground truncate">{c.full_name}</p>
                      {c.coach_bio && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{c.coach_bio}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleRequest(c.id)}
                      disabled={requestingId === c.id}
                      className="flex-shrink-0"
                    >
                      Request
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {link && link.status === "pending" && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-6 text-center border border-warning/30 bg-warning/5"
          >
            <Clock className="h-8 w-8 text-warning mx-auto mb-3" />
            <p className="font-display font-semibold text-foreground">Request sent to {link.coach.full_name}</p>
            <p className="text-xs text-muted-foreground mt-1">Waiting for them to accept.</p>
          </motion.div>
        )}

        {link && link.status === "declined" && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-6 text-center"
          >
            <p className="text-sm text-muted-foreground mb-4">
              {link.coach.full_name} declined your request. You can find another coach.
            </p>
            <Button
              size="sm"
              onClick={() => queryClient.invalidateQueries({ queryKey: ["my-coach-link", user?.id] })}
            >
              Browse Coaches
            </Button>
          </motion.div>
        )}

        {link && link.status === "accepted" && (
          <>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-2xl p-5 mb-6 flex items-center gap-4 border border-primary/20 bg-primary/5"
            >
              <div className="h-14 w-14 rounded-full gradient-primary flex items-center justify-center flex-shrink-0">
                <span className="font-display text-lg font-bold text-primary-foreground">
                  {initials(link.coach.full_name)}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-success" />
                  <p className="text-xs font-bold text-success uppercase tracking-wider">Your Coach</p>
                </div>
                <p className="font-display font-semibold text-foreground truncate">{link.coach.full_name}</p>
                {link.coach.coach_bio && (
                  <p className="text-xs text-muted-foreground mt-0.5">{link.coach.coach_bio}</p>
                )}
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Dumbbell className="h-4 w-4 text-primary" />
                <h2 className="font-display text-lg font-semibold text-foreground">Assigned Plans</h2>
              </div>
              {(plansQuery.data ?? []).length === 0 ? (
                <div className="glass rounded-2xl p-6 text-center text-sm text-muted-foreground">
                  No plans assigned yet
                </div>
              ) : (
                <div className="space-y-3">
                  {(plansQuery.data ?? []).map((plan) => (
                    <div key={plan.id} className={`glass rounded-2xl p-5 ${plan.active ? "" : "opacity-50"}`}>
                      <p className="font-display font-semibold text-foreground mb-1">{plan.exercise_name}</p>
                      <div className="flex gap-4 text-xs text-muted-foreground">
                        <span>{plan.sets} sets × {plan.rep_count} reps</span>
                        <span>{plan.frequency}</span>
                      </div>
                      {plan.notes && <p className="text-xs text-muted-foreground mt-2">{plan.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <div className="flex items-center gap-2 mb-3">
                <MessageSquare className="h-4 w-4 text-primary" />
                <h2 className="font-display text-lg font-semibold text-foreground">Coach Notes</h2>
              </div>
              {(notesQuery.data ?? []).length === 0 ? (
                <div className="glass rounded-2xl p-6 text-center text-sm text-muted-foreground">
                  No notes yet
                </div>
              ) : (
                <div className="glass rounded-2xl overflow-hidden divide-y divide-border/50">
                  {(notesQuery.data ?? []).map((n) => (
                    <div key={n.id} className="p-4">
                      <div className="flex items-center gap-2 mb-1">
                        {n.flagged && <Flag className="h-3.5 w-3.5 text-warning" />}
                        <span className="text-xs text-muted-foreground">
                          {new Date(n.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{n.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </>
        )}
      </div>
    </Layout>
  );
}