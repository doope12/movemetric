import { useState } from "react";
import { motion } from "framer-motion";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  Flame,
  CalendarDays,
  ChevronRight,
  Zap,
  TrendingUp,
  Dumbbell,
  Activity,
  Sparkles,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import WorkoutCheckIn from "@/components/WorkoutCheckIn";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getWorkouts,
  WorkoutRow,
  CheckIn,
  getTodayCheckIn,
  isOnboarded,
} from "@/lib/db";
import { generateTodaysWorkout, getDailyTip } from "@/lib/aiCoach";
import { useProfile } from "@/contexts/ProfileContext";

function daysSince(dateStr: string): number {
  const d = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
}

function getStreak(workouts: WorkoutRow[]): number {
  if (workouts.length === 0) return 0;
  const dates = workouts.map((w) => new Date(w.created_at).toDateString());
  const unique = [...new Set(dates)];
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 30; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (unique.includes(d.toDateString())) streak++;
    else break;
  }
  return streak;
}

/**
 * Readiness score (40–100):
 * How recovered you likely are before your next workout.
 * Factors: rest since last workout, fatigue detected, and form score.
 * — Same-day high-fatigue sessions lower readiness temporarily.
 * — 24 h of rest restores baseline. 48 h+ restores full readiness.
 */
function getReadinessScore(workouts: WorkoutRow[]): {
  score: number;
  label: string;
  color: string;
  factors: string[];
} {
  if (workouts.length === 0)
    return {
      score: 100,
      label: "Ready to train",
      color: "text-success",
      factors: ["No workouts yet — fully fresh"],
    };

  const last = workouts[0];
  const lastFatigue = last.fatigue_events ?? 0;
  const lastForm = last.form_score ?? 100;
  const daysAgo = daysSince(last.created_at);

  let score = 100;
  const factors: string[] = [];

  if (daysAgo === 0 && lastFatigue >= 3) {
    score -= 20;
    factors.push(`Fatigue detected — ${lastFatigue} events today`);
  }
  if (daysAgo === 0 && lastForm < 60) {
    score -= 15;
    factors.push("Form dipped — muscles may need a breather");
  }
  if (daysAgo === 0 && lastFatigue === 0 && lastForm >= 80) {
    factors.push("Clean workout — minimal recovery needed");
  }
  if (daysAgo >= 1) {
    factors.push(`${daysAgo}d rest since last workout`);
  }
  if (daysAgo >= 2) {
    score = Math.min(100, score + 10);
  }

  score = Math.max(40, Math.min(100, score));

  const label = score >= 85 ? "Primed" : score >= 65 ? "Good to train" : "Go light today";
  const color = score >= 85 ? "text-success" : score >= 65 ? "text-warning" : "text-destructive";
  return { score, label, color, factors };
}

export default function Index() {
  const { profile } = useProfile();
  const queryClient = useQueryClient();
  const [checkInOpen, setCheckInOpen] = useState(false);

  const { data: onboarded, isLoading: onboardedLoading } = useQuery({
    queryKey: ["onboarded"],
    queryFn: isOnboarded,
  });
  const { data: allWorkouts } = useQuery({ queryKey: ["workouts"], queryFn: getWorkouts });
  const { data: checkIn } = useQuery({ queryKey: ["today-checkin"], queryFn: getTodayCheckIn });

  if (onboardedLoading) return null;
  if (!onboarded) return <Navigate to="/onboarding" replace />;

  const workouts: WorkoutRow[] = (allWorkouts ?? []).slice(0, 30);
  const hasData = workouts.length > 0;
  const streak = getStreak(workouts);
  const readiness = getReadinessScore(workouts);
  const lastWorkout = workouts[0];
  const daysSinceLast = lastWorkout ? daysSince(lastWorkout.created_at) : null;

  const weeklyCalories = workouts
    .filter((w) => daysSince(w.created_at) < 7)
    .reduce((s, w) => s + (w.calories ?? 0), 0);

  const todaysPlan = checkIn ? generateTodaysWorkout(checkIn, profile, workouts) : null;
  const tip = getDailyTip();

  return (
    <Layout>
      <div className="container px-4 py-6 pb-24 md:pb-8 max-w-4xl mx-auto">
        {/* Header row */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 text-center"
        >
          <h1
            className="text-5xl text-foreground leading-tight"
            style={{ fontFamily: "'Cormorant Garamond', serif", fontStyle: "italic", fontWeight: 800 }}
          >
            Hey, {profile?.full_name?.split(" ")[0] || "there"}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {hasData
              ? "Every rep tracked. Every session smarter."
              : "MoveMetric is ready to watch your first rep."}
          </p>
        </motion.div>

        {/* TOP STATS ROW */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          {/* Readiness — spans 2 cols */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 }}
            className="col-span-2 glass rounded-2xl p-5 flex gap-5 items-center"
          >
            <div className="flex-shrink-0">
              <div
                className={`w-20 h-20 rounded-2xl flex flex-col items-center justify-center ${
                  readiness.score >= 85
                    ? "bg-success/10"
                    : readiness.score >= 65
                    ? "bg-warning/10"
                    : "bg-destructive/10"
                }`}
              >
                <Zap className={`h-5 w-5 mb-0.5 ${readiness.color}`} />
                <p className={`font-display text-3xl font-extrabold leading-none ${readiness.color}`}>
                  {readiness.score}
                </p>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-0.5">
                Readiness Score
              </p>
              <p className={`font-display text-lg font-bold ${readiness.color}`}>{readiness.label}</p>
              <ul className="mt-1.5 space-y-0.5">
                {readiness.factors.slice(0, 2).map((f, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/50 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground/60 mt-1.5 italic">
                Based on fatigue, form score &amp; rest since last workout
              </p>
            </div>
          </motion.div>

          {/* Streak */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="glass rounded-2xl p-5 flex flex-col justify-between"
          >
            <div className="flex items-center gap-2 mb-2">
              <Flame className="h-4 w-4 text-warning" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Streak</p>
            </div>
            <div>
              <p className="font-display text-4xl font-extrabold text-foreground">{streak}</p>
              <p className="text-xs font-semibold text-muted-foreground mt-0.5">
                {streak === 0 ? "Start today" : streak === 1 ? "day active" : "days active"}
              </p>
            </div>
          </motion.div>

          {/* Workouts total */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-2xl p-5 flex flex-col justify-between"
          >
            <div className="flex items-center gap-2 mb-2">
              <Activity className="h-4 w-4 text-primary" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Workouts</p>
            </div>
            <div>
              <p className="font-display text-4xl font-extrabold text-primary">{workouts.length}</p>
              <p className="text-xs font-semibold text-muted-foreground mt-0.5">completed</p>
            </div>
          </motion.div>
        </div>

        {/* MAIN ROW — Today's Focus + calories & tip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          {/* Today's Focus — spans 2 cols */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="md:col-span-2 glass rounded-2xl p-6 border border-primary/20 bg-primary/5 flex flex-col"
          >
            <p className="text-xs font-bold text-primary uppercase tracking-wider mb-1">Today's Focus</p>

            {todaysPlan ? (
              <>
                <div className="space-y-2 mt-2 mb-3">
                  {todaysPlan.items.map((item) => (
                    <Link
                      key={item.exerciseId}
                      to={`/session/${item.exerciseId}`}
                      className="flex items-center gap-3 p-3 rounded-xl glass hover:bg-primary/10 transition-colors group"
                    >
                      <div className="bg-primary/10 rounded-lg p-2 flex-shrink-0">
                        <Dumbbell className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.sets} sets × {item.reps}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                    </Link>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed mt-auto">
                  {todaysPlan.note}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-bold text-foreground mt-1">
                  How are you feeling today?
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed mt-2 mb-5">
                  A 30-second check-in lets your AI coach tune today's workout to your energy, sleep,
                  and soreness — so every session lands right.
                </p>
                <div className="flex gap-3 mt-auto">
                  <Button variant="hero" className="flex-1" onClick={() => setCheckInOpen(true)}>
                    Start Today's Check-In
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </>
            )}
          </motion.div>

          {/* Right column: weekly calories + daily tip */}
          <div className="flex flex-col gap-3">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14 }}
              className="glass rounded-2xl p-5 flex-1 flex flex-col justify-between"
            >
              <div className="flex items-center gap-2 mb-3">
                <Flame className="h-4 w-4 text-destructive" />
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  This Week
                </p>
              </div>
              <div>
                <p className="font-display text-4xl font-extrabold text-foreground">
                  {weeklyCalories}
                  <span className="text-base text-muted-foreground font-bold ml-1">kcal</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {weeklyCalories === 0 ? "No burns logged yet" : "burned in the last 7 days"}
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="glass rounded-2xl p-5 flex-1"
            >
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-clinical" />
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  AI Coach Tip
                </p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{tip}</p>
            </motion.div>
          </div>
        </div>

        {/* BOTTOM ROW — last workout recap + quick access */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Last workout recap */}
          {hasData && lastWorkout ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 }}
              className="md:col-span-2 glass rounded-2xl p-5"
            >
              <div className="flex items-center gap-2 mb-4">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs font-bold text-foreground uppercase tracking-wider">Last Workout</p>
                <span className="ml-auto text-xs text-muted-foreground">
                  {daysSinceLast === 0 ? "Today" : daysSinceLast === 1 ? "Yesterday" : `${daysSinceLast}d ago`}
                </span>
              </div>
              <p className="font-display text-lg font-semibold text-foreground mb-4">
                {lastWorkout.exercise_name}
              </p>
              <div className="grid grid-cols-3 gap-4">
                <div className="glass rounded-xl p-3 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Form Score</p>
                  <p
                    className={`font-display text-xl font-bold ${
                      (lastWorkout.form_score ?? 0) >= 85
                        ? "text-success"
                        : (lastWorkout.form_score ?? 0) >= 65
                        ? "text-warning"
                        : "text-destructive"
                    }`}
                  >
                    {lastWorkout.form_score ?? 0}%
                  </p>
                </div>
                <div className="glass rounded-xl p-3 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Balance</p>
                  <p
                    className={`font-display text-xl font-bold ${
                      lastWorkout.balance_index == null
                        ? "text-muted-foreground"
                        : lastWorkout.balance_index < 10
                        ? "text-success"
                        : lastWorkout.balance_index < 20
                        ? "text-warning"
                        : "text-destructive"
                    }`}
                  >
                    {lastWorkout.balance_index != null
                      ? `${lastWorkout.balance_index.toFixed(1)}%`
                      : "—"}
                  </p>
                </div>
                <div className="glass rounded-xl p-3 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Fatigue</p>
                  <p
                    className={`font-display text-xl font-bold ${
                      lastWorkout.fatigue_events === 0 ? "text-success" : "text-warning"
                    }`}
                  >
                    {lastWorkout.fatigue_events === 0 ? "None" : `${lastWorkout.fatigue_events}×`}
                  </p>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 }}
              className="md:col-span-2 glass rounded-2xl p-6 flex items-center gap-5"
            >
              <div className="gradient-primary rounded-2xl p-4 shadow-glow flex-shrink-0">
                <TrendingUp className="h-7 w-7 text-primary-foreground" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold text-foreground mb-1">
                  Your stats start here
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  MoveMetric scores your form from rep one — every workout sharpens your coaching, your
                  readiness, and your progress charts.
                </p>
              </div>
            </motion.div>
          )}

          {/* Quick access */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22 }}
            className="glass rounded-2xl p-5 flex flex-col gap-3"
          >
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Quick Access
            </p>
            <Link
              to="/progress"
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/30 transition-colors group"
            >
              <div className="bg-clinical/10 rounded-lg p-2">
                <TrendingUp className="h-4 w-4 text-clinical" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">Progress</p>
                <p className="text-xs text-muted-foreground">Charts &amp; trends</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              to="/nutrition"
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/30 transition-colors group"
            >
              <div className="bg-success/10 rounded-lg p-2">
                <Utensils className="h-4 w-4 text-success" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">Nutrition</p>
                <p className="text-xs text-muted-foreground">Fuel your training</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              to="/exercises"
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/30 transition-colors group"
            >
              <div className="bg-primary/10 rounded-lg p-2">
                <Dumbbell className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">Exercises</p>
                <p className="text-xs text-muted-foreground">Full movement library</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </motion.div>
        </div>
      </div>

      <WorkoutCheckIn
        open={checkInOpen}
        onOpenChange={setCheckInOpen}
        onComplete={() => queryClient.invalidateQueries({ queryKey: ["today-checkin"] })}
      />
    </Layout>
  );
}
