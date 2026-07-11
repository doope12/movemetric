import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Play, ChevronRight, Clock, Dumbbell, Sparkles, Star, AlertTriangle, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import { useQuery } from "@tanstack/react-query";
import { exercises, difficultyColor } from "@/lib/exercises";
import { getPlans, getWorkouts } from "@/lib/db";
import { generateRecommendation } from "@/lib/aiCoach";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/contexts/ProfileContext";

export default function Exercises() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const { data: workouts = [] } = useQuery({ queryKey: ["workouts"], queryFn: getWorkouts });
  const { data: allPlans = [] } = useQuery({
    queryKey: ["my-plans", user?.id],
    queryFn: () => getPlans(user!.id),
    enabled: !!user,
  });
  const recommendation = generateRecommendation(workouts, profile);
  const plans = allPlans.filter((p) => p.active);

  return (
    <Layout>
      <div className="container px-4 py-8 pb-24 md:pb-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="font-display text-3xl font-bold text-foreground">Exercise Library</h1>
          <p className="text-muted-foreground mt-1 text-sm">Every exercise is form-tracked by your camera</p>
        </motion.div>

        {/* Assigned by your coach */}
        {plans.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.02 }}
            className="mb-6"
          >
            <div className="flex items-center gap-2 mb-3">
              <div className="bg-primary/10 rounded-lg p-1.5">
                <Dumbbell className="h-4 w-4 text-primary" />
              </div>
              <p className="text-sm font-bold text-foreground uppercase tracking-wider">Assigned by Your Coach</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {plans.map((plan) => {
                const ex = exercises.find((e) => e.id === plan.exercise_id);
                return (
                  <div key={plan.id} className="glass rounded-2xl p-5 border border-primary/30 bg-primary/5 flex flex-col gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full">Coach Plan</span>
                        {ex && <span className="text-xs text-muted-foreground">{ex.category}</span>}
                      </div>
                      <h3 className="font-display text-lg font-bold text-foreground">{plan.exercise_name}</h3>
                      <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{plan.frequency}</span>
                        <span>{plan.sets} sets × {plan.rep_count} reps</span>
                      </div>
                      {plan.notes && <p className="text-xs text-muted-foreground/80 italic mt-2">"{plan.notes}"</p>}
                    </div>
                    <Button variant="hero" className="w-full mt-auto" asChild>
                      <Link to={`/session/${plan.exercise_id}`}>
                        <Play className="h-4 w-4 mr-2" />
                        Start Workout
                        <ChevronRight className="h-4 w-4 ml-auto" />
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* AI Recommendation */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.02 }}
          className="glass rounded-2xl p-5 mb-6 border border-primary/20 bg-primary/5"
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="gradient-primary rounded-lg p-1.5">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <p className="text-xs font-bold text-foreground uppercase tracking-wider">AI Coach Recommendation</p>
          </div>
          <div className="space-y-2">
            {recommendation.recommendedId && (
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-primary flex-shrink-0" />
                <p className="text-sm font-semibold text-foreground">
                  {exercises.find((e) => e.id === recommendation.recommendedId)?.name ?? recommendation.recommendedId}
                </p>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  recommendation.priority === "high" ? "bg-destructive/10 text-destructive" :
                  recommendation.priority === "low" ? "bg-muted/50 text-muted-foreground" :
                  "bg-warning/10 text-warning"
                }`}>{recommendation.priority}</span>
              </div>
            )}
            <p className="text-xs text-foreground/80 leading-relaxed">{recommendation.reason}</p>
            {recommendation.avoidId && recommendation.avoidReason && (
              <div className="flex items-start gap-2 text-xs text-foreground/70 border-t border-border/50 pt-2 mt-1">
                <AlertTriangle className="h-3.5 w-3.5 text-warning flex-shrink-0 mt-0.5" />
                <span><span className="font-semibold text-warning">Skip today:</span> {exercises.find((e) => e.id === recommendation.avoidId)?.name} — {recommendation.avoidReason}</span>
              </div>
            )}
          </div>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-2">
          {exercises.map((ex, i) => (
            <motion.div
              key={ex.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className={`glass rounded-2xl p-5 hover:shadow-glow transition-all duration-500 group flex flex-col gap-4 ${
                recommendation.recommendedId === ex.id ? "ring-2 ring-primary/40" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                      {ex.category}
                    </span>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${difficultyColor[ex.difficulty]}`}>
                      {ex.difficulty}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {ex.duration}
                    </span>
                    {recommendation.recommendedId === ex.id && (
                      <span className="text-xs font-bold text-primary flex items-center gap-1">
                        <Sparkles className="h-3 w-3" /> Recommended
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-foreground">{ex.name}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Equipment: {ex.equipment}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ex.muscleGroups.map((mg) => (
                  <span key={mg} className="text-xs px-2 py-0.5 rounded-full bg-muted/50 text-muted-foreground border border-border/50">
                    {mg}
                  </span>
                ))}
              </div>

              <p className="text-sm text-muted-foreground leading-relaxed">{ex.description}</p>

              <p className="text-xs text-foreground/70 flex items-start gap-1.5">
                <Camera className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                <span><span className="font-semibold text-foreground">Camera tracks:</span> {ex.cameraTracks}</span>
              </p>

              <Button variant="hero" className="w-full mt-auto" asChild>
                <Link to={`/session/${ex.id}`}>
                  <Play className="h-4 w-4 mr-2" />
                  Start Exercise
                  <ChevronRight className="h-4 w-4 ml-auto" />
                </Link>
              </Button>
            </motion.div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
