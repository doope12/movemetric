import { motion } from "framer-motion";
import {
  BarChart3,
  TrendingUp,
  Calendar,
  Activity,
  Flame,
  Zap,
  Dumbbell,
  ChevronRight,
  Sparkles,
  Loader2,
  AlertTriangle,
  ArrowUpRight,
  Scale,
  Plus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import SessionDetailSheet from "@/components/SessionDetailSheet";
import { getWorkouts, getWeightLog, logWeight, WorkoutRow, WeightEntry } from "@/lib/db";
import { generateProgressAnalysis, ProgressAnalysis } from "@/lib/aiCoach";

export default function Progress() {
  const queryClient = useQueryClient();
  const { data: workouts = [] } = useQuery({ queryKey: ["workouts"], queryFn: getWorkouts });
  const { data: weightLog = [] } = useQuery({ queryKey: ["weight-log"], queryFn: getWeightLog });
  const [weightInput, setWeightInput] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ProgressAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);

  // AI trajectory — synchronous, but a short delay sells the "thinking" moment
  useEffect(() => {
    if (workouts.length < 2) {
      setAnalysis(null);
      return;
    }
    setAnalysisLoading(true);
    const t = setTimeout(() => {
      setAnalysis(generateProgressAnalysis(workouts));
      setAnalysisLoading(false);
    }, 600);
    return () => clearTimeout(t);
  }, [workouts]);

  const hasData = workouts.length > 0;

  const stats = useMemo(() => {
    const avgForm =
      workouts.length > 0
        ? Math.round(workouts.reduce((s, w) => s + (w.form_score ?? 0), 0) / workouts.length)
        : null;
    return {
      completed: workouts.length,
      avgForm,
      totalCalories: workouts.reduce((s, w) => s + (w.calories ?? 0), 0),
      totalVolume: workouts.reduce((s, w) => s + (w.reps ?? 0), 0),
      totalFatigue: workouts.reduce((s, w) => s + (w.fatigue_events ?? 0), 0),
    };
  }, [workouts]);

  const formColor =
    stats.avgForm == null
      ? "text-muted-foreground"
      : stats.avgForm >= 85
      ? "text-success"
      : stats.avgForm >= 65
      ? "text-warning"
      : "text-destructive";

  const metricCards = [
    {
      icon: Calendar,
      label: "Workouts",
      value: String(stats.completed),
      sub: "Completed",
      color: "text-primary",
      bgColor: "bg-primary/10",
      borderColor: "border-primary/20",
    },
    {
      icon: Activity,
      label: "Avg Form Score",
      value: stats.avgForm != null ? `${stats.avgForm}%` : "—",
      sub: "Target: 85%+",
      color: formColor,
      bgColor: "bg-success/10",
      borderColor: "border-success/20",
    },
    {
      icon: Flame,
      label: "Calories Burned",
      value: stats.totalCalories.toLocaleString(),
      sub: "All workouts",
      color: "text-accent",
      bgColor: "bg-accent/10",
      borderColor: "border-accent/20",
    },
    {
      icon: Dumbbell,
      label: "Total Volume",
      value: stats.totalVolume.toLocaleString(),
      sub: "Reps tracked",
      color: "text-primary",
      bgColor: "bg-primary/10",
      borderColor: "border-primary/20",
    },
    {
      icon: Zap,
      label: "Fatigue Events",
      value: String(stats.totalFatigue),
      sub: "All workouts",
      color: stats.totalFatigue === 0 ? "text-success" : "text-warning",
      bgColor: "bg-warning/10",
      borderColor: "border-warning/20",
    },
  ];

  // Form score trend (oldest → newest)
  const formChartData = workouts
    .slice()
    .reverse()
    .map((w, i) => ({ session: i + 1, value: w.form_score ?? 0 }));

  // Calories per workout (oldest → newest)
  const calorieChartData = workouts
    .slice()
    .reverse()
    .map((w, i) => ({ session: i + 1, value: w.calories ?? 0 }));

  // Body weight trend
  const weightChartData = weightLog.map((e) => ({
    label: new Date(e.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    value: e.weight_kg,
  }));

  // Muscle group frequency
  const muscleFrequency = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of workouts) {
      for (const g of w.muscle_groups ?? []) {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [workouts]);
  const maxMuscleCount = muscleFrequency[0]?.[1] ?? 1;

  const handleLogWeight = async () => {
    const w = parseFloat(weightInput);
    if (!isNaN(w) && w > 20 && w < 400) {
      await logWeight(w);
      queryClient.invalidateQueries({ queryKey: ["weight-log"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setWeightInput("");
    }
  };

  return (
    <Layout>
      <div className="container px-4 py-8 pb-24 md:pb-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">Performance Analytics</p>
          <h1 className="font-display text-3xl font-bold text-foreground">Fitness Progress</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Every rep tracked by camera — watch your numbers climb.
          </p>
        </motion.div>

        {/* Metric grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-8">
          {metricCards.map((metric, i) => (
            <motion.div
              key={metric.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className={`glass rounded-2xl p-5 border ${metric.borderColor}`}
            >
              <div className={`${metric.bgColor} rounded-xl p-2 w-fit mb-3`}>
                <metric.icon className={`h-4 w-4 ${metric.color}`} />
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider leading-tight mb-1">
                {metric.label}
              </p>
              <p className={`font-display text-xl font-bold ${metric.color} leading-tight`}>{metric.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{metric.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* AI Trajectory Analysis */}
        {(analysisLoading || analysis) && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="glass rounded-2xl p-5 mb-6 border border-primary/20 bg-primary/5"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="gradient-primary rounded-lg p-1.5">
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              </div>
              <p className="text-xs font-bold text-foreground uppercase tracking-wider">AI Trajectory Analysis</p>
              {analysisLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />}
            </div>
            {analysisLoading && !analysis && (
              <div className="space-y-3">
                <div className="h-4 bg-muted/50 rounded animate-pulse w-3/4" />
                <div className="h-3 bg-muted/40 rounded animate-pulse w-full" />
                <div className="h-3 bg-muted/40 rounded animate-pulse w-5/6" />
              </div>
            )}
            {analysis && !analysisLoading && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      analysis.trend === "improving"
                        ? "bg-success/10 text-success"
                        : analysis.trend === "declining"
                        ? "bg-destructive/10 text-destructive"
                        : "bg-muted/50 text-muted-foreground"
                    }`}
                  >
                    {analysis.trend === "improving"
                      ? "↑ Improving"
                      : analysis.trend === "declining"
                      ? "↓ Declining"
                      : "→ Stable"}
                  </span>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">{analysis.narrative}</p>
                {analysis.keyMetric && (
                  <div className="flex items-start gap-2 text-xs text-foreground/80">
                    <ArrowUpRight className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                    <span>
                      <span className="font-semibold text-primary">Key metric:</span> {analysis.keyMetric}
                    </span>
                  </div>
                )}
                {analysis.risk && (
                  <div className="flex items-start gap-2 text-xs text-foreground/80">
                    <AlertTriangle className="h-3.5 w-3.5 text-warning flex-shrink-0 mt-0.5" />
                    <span>
                      <span className="font-semibold text-warning">Watch out:</span> {analysis.risk}
                    </span>
                  </div>
                )}
                {analysis.projection && (
                  <p className="text-xs text-muted-foreground italic border-t border-border/50 pt-2 mt-2">
                    {analysis.projection}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        )}

        {hasData ? (
          <>
            {/* Form score trend */}
            {formChartData.length >= 2 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
                className="glass rounded-2xl p-5 mb-6"
              >
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-foreground">Form Score Trend</p>
                  <span className="ml-auto text-xs text-muted-foreground">Target 85%+</span>
                </div>
                <ResponsiveContainer width="100%" height={140}>
                  <LineChart data={formChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="session"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickFormatter={(v) => `W${v}`}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickFormatter={(v) => `${v}%`}
                      width={36}
                      domain={[0, 100]}
                    />
                    <Tooltip
                      formatter={(v: number) => [`${v}%`, "Form Score"]}
                      labelFormatter={(l) => `Workout ${l}`}
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    {/* Target line at 85% */}
                    <Line
                      type="monotone"
                      dataKey={() => 85}
                      stroke="hsl(var(--success))"
                      strokeDasharray="4 4"
                      strokeWidth={1}
                      dot={false}
                      name="Target"
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "hsl(var(--primary))" }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </motion.div>
            )}

            {/* Calories per workout */}
            {calorieChartData.length >= 2 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="glass rounded-2xl p-5 mb-6"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Flame className="h-4 w-4 text-accent" />
                  <p className="text-sm font-semibold text-foreground">Calories Per Workout</p>
                </div>
                <ResponsiveContainer width="100%" height={120}>
                  <BarChart data={calorieChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="session"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickFormatter={(v) => `W${v}`}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      width={36}
                    />
                    <Tooltip
                      formatter={(v: number) => [`${v} kcal`, "Burned"]}
                      labelFormatter={(l) => `Workout ${l}`}
                      cursor={{ fill: "hsl(var(--muted) / 0.3)" }}
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="value" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </motion.div>
            )}

            {/* Muscle group frequency */}
            {muscleFrequency.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
                className="glass rounded-2xl p-5 mb-6"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Dumbbell className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-foreground">Muscle Group Coverage</p>
                  <span className="ml-auto text-xs text-muted-foreground">Workouts per group</span>
                </div>
                <div className="space-y-2.5">
                  {muscleFrequency.map(([group, count], i) => (
                    <div key={group} className="flex items-center gap-3">
                      <p className="text-xs font-semibold text-foreground w-24 flex-shrink-0 truncate">{group}</p>
                      <div className="flex-1 h-2.5 rounded-full bg-muted/40 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(count / maxMuscleCount) * 100}%` }}
                          transition={{ delay: 0.5 + i * 0.05, duration: 0.5, ease: "easeOut" }}
                          className="h-full rounded-full gradient-primary"
                        />
                      </div>
                      <p className="text-xs font-bold text-primary w-6 text-right flex-shrink-0">{count}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </>
        ) : (
          /* Empty state */
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="glass rounded-2xl p-8 text-center mb-6"
          >
            <BarChart3 className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm font-semibold text-muted-foreground">No workouts yet</p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              Complete your first camera-tracked workout to unlock your analytics
            </p>
          </motion.div>
        )}

        {/* Body weight trend + logger */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="glass rounded-2xl p-5 mb-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Scale className="h-4 w-4 text-success" />
            <p className="text-sm font-semibold text-foreground">Body Weight</p>
            {weightLog.length > 0 && (
              <span className="ml-auto text-xs text-muted-foreground">
                Latest: {weightLog[weightLog.length - 1].weight_kg} kg
              </span>
            )}
          </div>
          {weightChartData.length >= 2 ? (
            <ResponsiveContainer width="100%" height={120}>
              <LineChart data={weightChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  width={36}
                  domain={["dataMin - 2", "dataMax + 2"]}
                  tickFormatter={(v) => `${Math.round(v)}`}
                />
                <Tooltip
                  formatter={(v: number) => [`${v} kg`, "Weight"]}
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="hsl(var(--success))"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "hsl(var(--success))" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-muted-foreground mb-1">
              Log your weight a couple of times to unlock your trend chart.
            </p>
          )}
          <div className="flex items-center gap-2 mt-3">
            <input
              type="number"
              inputMode="decimal"
              placeholder="Today's weight (kg)"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogWeight()}
              className="flex-1 min-w-0 h-9 rounded-xl bg-muted/30 border border-border/50 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <Button size="sm" onClick={handleLogWeight} disabled={!weightInput}>
              <Plus className="h-4 w-4 mr-1" /> Log
            </Button>
          </div>
        </motion.div>

        {hasData && (
          <>
            {/* Workout history list */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
              className="glass rounded-2xl overflow-hidden mb-6"
            >
              <div className="p-5 border-b border-border/50">
                <p className="text-sm font-semibold text-foreground">Workout History</p>
                <p className="text-xs text-muted-foreground mt-0.5">Tap any workout for the full breakdown</p>
              </div>
              <div className="divide-y divide-border/50">
                {workouts.slice(0, 8).map((w) => (
                  <button
                    key={w.id}
                    onClick={() => setSelectedSessionId(w.id)}
                    className="w-full p-4 flex items-center justify-between gap-3 hover:bg-muted/20 transition-colors text-left"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{w.exercise_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(w.created_at).toLocaleDateString()} · {w.reps} reps
                      </p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Burned</p>
                        <p className="text-sm font-bold text-accent">{w.calories ?? 0} kcal</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Form</p>
                        <p
                          className={`text-sm font-bold ${
                            (w.form_score ?? 0) >= 85
                              ? "text-success"
                              : (w.form_score ?? 0) >= 65
                              ? "text-warning"
                              : "text-destructive"
                          }`}
                        >
                          {w.form_score ?? 0}%
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>

            <SessionDetailSheet
              sessionId={selectedSessionId}
              onClose={() => setSelectedSessionId(null)}
              onDeleted={() => {
                setSelectedSessionId(null);
                queryClient.invalidateQueries({ queryKey: ["workouts"] });
              }}
            />
          </>
        )}

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Button variant="hero" className="w-full" asChild>
            <Link to="/exercises">
              {hasData ? "Start Your Next Workout" : "Start Your First Workout"}
            </Link>
          </Button>
        </motion.div>
      </div>
    </Layout>
  );
}
