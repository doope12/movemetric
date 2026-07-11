import { useLocation, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  AlertTriangle,
  Clock,
  RotateCcw,
  Home,
  Loader2,
  Sparkles,
  ThumbsUp,
  Target,
  ChevronRight,
  Trash2,
  Video,
  Flame,
  Zap,
  Scale,
  Dumbbell,
  HeartPulse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import { useState, useEffect, useRef, useMemo } from "react";
import { toast } from "sonner";
import { saveWorkout, deleteWorkout, getProfile, uploadWorkoutVideo } from "@/lib/db";
import {
  generateWorkoutInsight,
  estimateCalories,
  generateRecovery,
  getMuscleGroupsFor,
  WorkoutInsight,
} from "@/lib/aiCoach";

interface SessionData {
  exerciseId: string;
  exercise: string;
  reps: number;
  errors: number;
  maxAngle: number;
  avgAngle: number;
  duration: number;
  asymmetryIndex: number;
  fatigueEvents: number;
  qualityPct: number;
  angleHistory: number[];
  errorTimestamps?: number[];
  errorMessages?: string[];
  recordingUrl?: string | null;
  recordingBlob?: Blob | null;
}

export default function Summary() {
  const location = useLocation();
  const data = location.state as SessionData | null;
  const [insight, setInsight] = useState<WorkoutInsight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [calories, setCalories] = useState(0);
  const [muscleGroups, setMuscleGroups] = useState<string[]>([]);
  const [discarded, setDiscarded] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const savedRef = useRef(false);
  const navigate = useNavigate();

  // Replay works from the in-memory recording; it is not persisted.
  const replayUrl = useMemo(() => {
    if (!data) return null;
    if (data.recordingUrl) return data.recordingUrl;
    if (data.recordingBlob) return URL.createObjectURL(data.recordingBlob);
    return null;
  }, [data]);

  useEffect(() => {
    if (!data || savedRef.current) return;
    savedRef.current = true;

    let cancelled = false;

    (async () => {
      const profile = await getProfile();
      const kcal = estimateCalories(data.exerciseId, data.duration, profile.weight_kg);
      const groups = getMuscleGroupsFor(data.exerciseId);
      if (cancelled) return;
      setCalories(kcal);
      setMuscleGroups(groups);

      const workoutId = crypto.randomUUID();
      let recordingPath: string | null = null;
      if (data.recordingBlob) {
        try {
          recordingPath = await uploadWorkoutVideo(workoutId, data.recordingBlob);
        } catch (err) {
          console.error("Video upload failed:", err);
          toast.error("Couldn't save the workout video — the rest of your stats were saved fine.");
        }
      }
      if (cancelled) return;

      const row = await saveWorkout(
        {
          exercise_id: data.exerciseId,
          exercise_name: data.exercise,
          reps: data.reps,
          form_issues: data.errors,
          max_angle: data.maxAngle,
          avg_angle: data.avgAngle,
          duration: data.duration,
          form_score: data.qualityPct,
          balance_index: data.asymmetryIndex,
          fatigue_events: data.fatigueEvents,
          calories: kcal,
          muscle_groups: groups,
          angle_history: data.angleHistory ?? [],
          error_timestamps: data.errorTimestamps ?? [],
          error_messages: data.errorMessages ?? [],
          recording_url: recordingPath,
        },
        workoutId
      );
      if (cancelled) return;
      setSavedId(row.id);

      // AI insight is computed locally — brief "analyzing" pause for polish.
      setInsightLoading(true);
      setTimeout(() => {
        if (cancelled) return;
        setInsight(
          generateWorkoutInsight({
            exerciseId: data.exerciseId,
            reps: data.reps,
            formIssues: data.errors,
            formScore: data.qualityPct,
            balanceIndex: data.asymmetryIndex,
            fatigueEvents: data.fatigueEvents,
            duration: data.duration,
            errorMessages: data.errorMessages,
          })
        );
        setInsightLoading(false);
      }, 800);
    })();

    return () => {
      cancelled = true;
    };
  }, [data]);

  if (!data) {
    return (
      <Layout>
        <div className="container px-4 py-16 text-center">
          <p className="text-muted-foreground">No workout data found.</p>
          <Button variant="hero" asChild className="mt-4">
            <Link to="/exercises">Start a Workout</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  const score = data.qualityPct ?? 100;
  const scoreColor = score >= 85 ? "text-success" : score >= 65 ? "text-warning" : "text-destructive";
  const scoreLabel =
    score >= 85 ? "Elite technique" : score >= 65 ? "Strong — keep sharpening" : "Dial in your form next workout";

  const recovery = generateRecovery({
    fatigueEvents: data.fatigueEvents,
    formScore: score,
    duration: data.duration,
  });

  const statCards = [
    { icon: CheckCircle2, label: "Reps", value: data.reps, color: "text-success", bgColor: "bg-success/10" },
    { icon: AlertTriangle, label: "Form Fixes", value: data.errors, color: data.errors === 0 ? "text-success" : data.errors <= 3 ? "text-warning" : "text-destructive", bgColor: data.errors === 0 ? "bg-success/10" : data.errors <= 3 ? "bg-warning/10" : "bg-destructive/10" },
    { icon: Flame, label: "Calories", value: `${calories} kcal`, color: "text-primary", bgColor: "bg-primary/10" },
    { icon: Clock, label: "Duration", value: formatTime(data.duration), color: "text-info", bgColor: "bg-info/10" },
  ];

  return (
    <Layout>
      <div className="container px-4 py-8 pb-24 md:pb-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="gradient-primary rounded-full p-4 w-fit mx-auto mb-4 shadow-glow">
            <CheckCircle2 className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="font-display text-3xl font-bold text-foreground">Workout Complete</h1>
          <p className="text-muted-foreground mt-1">{data.exercise}</p>
        </motion.div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          {statCards.map((card, i) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.05 }}
              className="glass rounded-2xl p-5"
            >
              <div className={`${card.bgColor} rounded-xl p-2 w-fit mb-3`}>
                <card.icon className={`h-5 w-5 ${card.color}`} />
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {card.label}
              </p>
              <p className={`font-display text-2xl font-bold ${card.color} mt-1`}>{card.value}</p>
            </motion.div>
          ))}
        </div>

        {/* Workout score / balance / fatigue */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass rounded-2xl p-6 mb-6 grid grid-cols-3 gap-4 items-center"
        >
          <div className="text-center">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">
              Workout Score
            </p>
            <p className={`font-display text-5xl font-extrabold ${scoreColor}`}>{score}</p>
            <p className="text-xs text-muted-foreground mt-1">{scoreLabel}</p>
          </div>
          <div className="text-center">
            <div className="bg-primary/10 rounded-xl p-2 w-fit mx-auto mb-2">
              <Scale className="h-4 w-4 text-primary" />
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
              Balance
            </p>
            <p
              className={`font-display text-xl font-bold ${
                data.asymmetryIndex === 0
                  ? "text-muted-foreground"
                  : data.asymmetryIndex < 10
                  ? "text-success"
                  : data.asymmetryIndex < 20
                  ? "text-warning"
                  : "text-destructive"
              }`}
            >
              {data.asymmetryIndex > 0 ? `${data.asymmetryIndex}%` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">lower is better</p>
          </div>
          <div className="text-center">
            <div className={`${data.fatigueEvents === 0 ? "bg-success/10" : "bg-warning/10"} rounded-xl p-2 w-fit mx-auto mb-2`}>
              <Zap className={`h-4 w-4 ${data.fatigueEvents === 0 ? "text-success" : "text-warning"}`} />
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
              Fatigue
            </p>
            <p
              className={`font-display text-xl font-bold ${
                data.fatigueEvents === 0 ? "text-success" : "text-warning"
              }`}
            >
              {data.fatigueEvents === 0 ? "None" : `${data.fatigueEvents}×`}
            </p>
            <p className="text-xs text-muted-foreground">breakdowns</p>
          </div>
        </motion.div>

        {/* Muscles trained */}
        {muscleGroups.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="glass rounded-2xl p-5 mb-6"
          >
            <div className="flex items-center gap-2 mb-3">
              <Dumbbell className="h-4 w-4 text-primary" />
              <p className="text-xs font-bold text-foreground uppercase tracking-wider">Muscles Trained</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {muscleGroups.map((g) => (
                <span
                  key={g}
                  className="text-xs font-semibold px-3 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20"
                >
                  {g}
                </span>
              ))}
            </div>
          </motion.div>
        )}

        {/* AI Coach insight */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass rounded-2xl p-5 mb-6 border border-primary/20 bg-primary/5"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="gradient-primary rounded-lg p-1.5">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <p className="text-xs font-bold text-foreground uppercase tracking-wider">MoveMetric AI Coach</p>
            {insightLoading && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />
            )}
          </div>

          {insightLoading && !insight && (
            <div className="space-y-3">
              <div className="h-4 bg-muted/50 rounded animate-pulse w-3/4" />
              <div className="h-3 bg-muted/40 rounded animate-pulse w-full" />
              <div className="h-3 bg-muted/40 rounded animate-pulse w-5/6" />
            </div>
          )}

          {insight && (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-foreground leading-snug">{insight.headline}</p>

              {insight.strengths.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <ThumbsUp className="h-3.5 w-3.5 text-success" />
                    <p className="text-xs font-bold text-success uppercase tracking-wider">What you crushed</p>
                  </div>
                  <ul className="space-y-1.5">
                    {insight.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                        <ChevronRight className="h-3.5 w-3.5 text-success flex-shrink-0 mt-0.5" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {insight.corrections.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                    <p className="text-xs font-bold text-warning uppercase tracking-wider">Level-up notes</p>
                  </div>
                  <ul className="space-y-1.5">
                    {insight.corrections.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                        <ChevronRight className="h-3.5 w-3.5 text-warning flex-shrink-0 mt-0.5" />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {insight.focus && (
                <div className="border-t border-border/50 pt-3">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Target className="h-3.5 w-3.5 text-primary" />
                    <p className="text-xs font-bold text-primary uppercase tracking-wider">Next workout focus</p>
                  </div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{insight.focus}</p>
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* Recovery */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="glass rounded-2xl p-5 mb-6"
        >
          <div className="flex items-center gap-2 mb-3">
            <HeartPulse className="h-4 w-4 text-success" />
            <p className="text-xs font-bold text-foreground uppercase tracking-wider">Recovery</p>
          </div>
          <ul className="space-y-1.5">
            {recovery.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                <ChevronRight className="h-3.5 w-3.5 text-success flex-shrink-0 mt-0.5" />
                {r}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Replay (in-memory only — recordings aren't stored) */}
        {showReplay && replayUrl && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-4 mb-6"
          >
            <div className="flex items-center gap-2 mb-3">
              <Video className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold text-foreground">Workout Replay</p>
            </div>
            <div className="rounded-xl overflow-hidden bg-foreground aspect-video">
              <video src={replayUrl} className="w-full h-full object-cover" controls playsInline />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              This video is saved to your workout history — your coach can review it too if you're linked.
            </p>
          </motion.div>
        )}

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <Button variant="hero" className="flex-1" asChild>
            <Link to="/exercises">
              <RotateCcw className="h-4 w-4 mr-2" />
              New Workout
            </Link>
          </Button>
          {replayUrl && (
            <Button variant="outline" className="flex-1" onClick={() => setShowReplay((v) => !v)}>
              <Video className="h-4 w-4 mr-2" />
              {showReplay ? "Hide Replay" : "Replay"}
            </Button>
          )}
          <Button
            variant="outline"
            className="flex-1 border-destructive/30 text-destructive hover:bg-destructive/10"
            onClick={() => {
              if (!savedId || discarded) return;
              deleteWorkout(savedId);
              setDiscarded(true);
              toast.success("Workout discarded.");
              navigate("/exercises");
            }}
            disabled={!savedId || discarded}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {discarded ? "Discarded" : "Discard Workout"}
          </Button>
          <Button variant="outline" className="flex-1" asChild>
            <Link to="/home">
              <Home className="h-4 w-4 mr-2" />
              Dashboard
            </Link>
          </Button>
        </motion.div>
      </div>
    </Layout>
  );
}
