import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft, TrendingUp, Activity, AlertTriangle, Target, Zap,
  MessageSquare, Flag, Plus, Save, Sparkles, Flame, Video, VideoOff,
  ChevronDown, ChevronUp, Pill, ExternalLink
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import CoachLayout from "@/components/CoachLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getClientProfile, getClientWorkouts, getCoachNotes, addCoachNote,
  getPlans, addPlan, getSignedVideoUrl, getCoachRecommendations, addCoachRecommendation,
  WorkoutRow
} from "@/lib/db";
import { generateProgressAnalysis } from "@/lib/aiCoach";
import { exercises } from "@/lib/exercises";
import { toast } from "sonner";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from "recharts";

const FREQUENCIES = ["2x per week", "3x per week", "4x per week", "5x per week", "Daily"];

function WorkoutRow_({ w }: { w: WorkoutRow }) {
  const [expanded, setExpanded] = useState(false);
  const videoQuery = useQuery({
    queryKey: ["workout-video", w.id],
    queryFn: () => getSignedVideoUrl(w.recording_url!),
    enabled: expanded && !!w.recording_url,
  });

  return (
    <div>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-muted/20 transition-colors"
      >
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{w.exercise_name}</p>
          <p className="text-xs text-muted-foreground">
            {new Date(w.created_at).toLocaleString()} · {w.reps} reps · {w.form_issues} form issues
          </p>
          {w.muscle_groups.length > 0 && (
            <p className="text-xs text-muted-foreground mt-0.5">{w.muscle_groups.join(" · ")}</p>
          )}
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Calories</p>
            <p className="text-sm font-bold text-foreground">{w.calories} kcal</p>
          </div>
          {w.balance_index != null && (
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Balance</p>
              <p className={`text-sm font-bold ${w.balance_index < 10 ? "text-success" : w.balance_index < 20 ? "text-warning" : "text-destructive"}`}>
                {w.balance_index.toFixed(1)}%
              </p>
            </div>
          )}
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Form</p>
            <p className={`text-sm font-bold ${(w.form_score ?? 0) >= 85 ? "text-success" : (w.form_score ?? 0) >= 65 ? "text-warning" : "text-destructive"}`}>
              {w.form_score}%
            </p>
          </div>
          {w.recording_url ? (
            <Video className="h-4 w-4 text-primary flex-shrink-0" />
          ) : (
            <VideoOff className="h-4 w-4 text-muted-foreground/40 flex-shrink-0" />
          )}
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          )}
        </div>
      </button>
      {expanded && (
        <div className="px-4 pb-4">
          {!w.recording_url ? (
            <p className="text-xs text-muted-foreground">No video was recorded for this workout.</p>
          ) : videoQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading video...</p>
          ) : videoQuery.data ? (
            <div className="rounded-xl overflow-hidden bg-foreground aspect-video">
              <video src={videoQuery.data} className="w-full h-full object-cover" controls playsInline />
            </div>
          ) : (
            <p className="text-xs text-destructive">Couldn't load this video.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function CoachClientView() {
  const { clientId } = useParams();
  const id = clientId ?? "";
  const queryClient = useQueryClient();

  // Note form
  const [newNote, setNewNote] = useState("");
  const [noteFlagged, setNoteFlagged] = useState(false);

  // Plan form
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planExerciseId, setPlanExerciseId] = useState("");
  const [planSets, setPlanSets] = useState(3);
  const [planReps, setPlanReps] = useState(10);
  const [planFrequency, setPlanFrequency] = useState("3x per week");
  const [planNotes, setPlanNotes] = useState("");

  // Recommendation form
  const [recName, setRecName] = useState("");
  const [recNote, setRecNote] = useState("");
  const [recLink, setRecLink] = useState("");

  const profileQuery = useQuery({ queryKey: ["client-profile", id], queryFn: () => getClientProfile(id) });
  const workoutsQuery = useQuery({ queryKey: ["client-workouts", id], queryFn: () => getClientWorkouts(id) });
  const notesQuery = useQuery({ queryKey: ["client-notes", id], queryFn: () => getCoachNotes(id) });
  const plansQuery = useQuery({ queryKey: ["client-plans", id], queryFn: () => getPlans(id) });
  const recsQuery = useQuery({ queryKey: ["client-recs", id], queryFn: () => getCoachRecommendations(id) });

  const profile = profileQuery.data ?? null;
  const workouts = workoutsQuery.data ?? [];
  const notes = notesQuery.data ?? [];
  const plans = plansQuery.data ?? [];
  const recommendations = recsQuery.data ?? [];
  const analysis = useMemo(() => generateProgressAnalysis(workouts), [workouts]);

  const noteMutation = useMutation({
    mutationFn: addCoachNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-notes", id] });
      toast.success("Note saved");
    },
    onError: (err: any) => toast.error(err.message ?? "Could not save note"),
  });

  const planMutation = useMutation({
    mutationFn: addPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-plans", id] });
      toast.success("Workout plan assigned — the client sees it immediately");
    },
    onError: (err: any) => toast.error(err.message ?? "Could not assign plan"),
  });

  const recMutation = useMutation({
    mutationFn: addCoachRecommendation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-recs", id] });
      toast.success("Recommendation sent — the client sees it in Nutrition");
    },
    onError: (err: any) => toast.error(err.message ?? "Could not save recommendation"),
  });

  function saveRecommendation() {
    if (!clientId || !recName.trim()) return;
    recMutation.mutate({
      user_id: clientId,
      name: recName.trim(),
      note: recNote.trim() || null,
      link: recLink.trim() || null,
    });
    setRecName("");
    setRecNote("");
    setRecLink("");
  }

  function saveNote() {
    if (!clientId || !newNote.trim()) return;
    noteMutation.mutate({ client_id: clientId, workout_id: null, note: newNote.trim(), flagged: noteFlagged });
    setNewNote("");
    setNoteFlagged(false);
  }

  function savePlan() {
    if (!clientId || !planExerciseId) return;
    const ex = exercises.find((e) => e.id === planExerciseId);
    planMutation.mutate({
      client_id: clientId,
      exercise_id: planExerciseId,
      exercise_name: ex?.name ?? planExerciseId,
      sets: planSets,
      rep_count: planReps,
      frequency: planFrequency,
      notes: planNotes,
    });
    setShowPlanForm(false);
    setPlanExerciseId("");
    setPlanSets(3);
    setPlanReps(10);
    setPlanFrequency("3x per week");
    setPlanNotes("");
  }

  // Chart data
  const formScoreChartData = workouts.slice().reverse()
    .map((w, i) => ({ workout: i + 1, score: w.form_score ?? 0, date: new Date(w.created_at).toLocaleDateString() }));

  const caloriesChartData = workouts.slice().reverse()
    .map((w, i) => ({ workout: i + 1, kcal: w.calories ?? 0 }));

  // Stats
  const avgFormScore = workouts.length > 0
    ? Math.round(workouts.reduce((s, w) => s + (w.form_score ?? 0), 0) / workouts.length)
    : null;
  const latestBalance = workouts.length > 0 && workouts[0].balance_index != null
    ? workouts[0].balance_index
    : null;
  const totalCalories = workouts.reduce((s, w) => s + (w.calories ?? 0), 0);

  const clientName = profile?.full_name ?? "Client";

  return (
    <CoachLayout>
      <div className="container px-4 py-6 pb-24 md:pb-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <Link to="/coach" className="flex items-center gap-1 text-sm text-primary hover:underline mb-3">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
          <h1 className="font-display text-3xl font-bold text-foreground">{clientName}</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {workouts.length} workouts tracked
            {workouts.length > 0 && ` · First workout ${new Date(workouts[workouts.length - 1].created_at).toLocaleDateString()}`}
          </p>
        </motion.div>

        {/* Key metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { icon: Target, label: "Avg Form Score", value: avgFormScore != null ? `${avgFormScore}%` : "—", color: avgFormScore != null && avgFormScore >= 85 ? "text-success" : avgFormScore != null && avgFormScore >= 65 ? "text-warning" : "text-destructive" },
            { icon: TrendingUp, label: "L/R Balance", value: latestBalance != null ? `${latestBalance.toFixed(1)}%` : "—", color: latestBalance != null && latestBalance < 10 ? "text-success" : latestBalance != null && latestBalance < 20 ? "text-warning" : "text-destructive" },
            { icon: Activity, label: "Workouts", value: String(workouts.length), color: "text-primary" },
            { icon: Flame, label: "Total Calories", value: `${totalCalories} kcal`, color: "text-primary" },
          ].map((m, i) => (
            <motion.div key={m.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl p-5">
              <m.icon className={`h-4 w-4 ${m.color} mb-2`} />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{m.label}</p>
              <p className={`font-display text-2xl font-bold ${m.color}`}>{m.value}</p>
            </motion.div>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="w-full grid grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="plans">Plans</TabsTrigger>
            <TabsTrigger value="nutrition">Nutrition</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="workouts">Workouts</TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB */}
          <TabsContent value="overview" className="space-y-6">
            {/* AI progress analysis */}
            {analysis && (
              <div className="glass rounded-2xl p-5 border border-primary/20 bg-primary/5">
                <div className="flex items-center gap-2 mb-3">
                  <div className="gradient-primary rounded-lg p-1.5">
                    <Sparkles className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <p className="text-xs font-bold text-foreground uppercase tracking-wider">AI Progress Analysis</p>
                  <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full capitalize ${
                    analysis.trend === "improving" ? "bg-success/10 text-success" :
                    analysis.trend === "declining" ? "bg-destructive/10 text-destructive" :
                    "bg-warning/10 text-warning"
                  }`}>{analysis.trend}</span>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed mb-2">{analysis.narrative}</p>
                <p className="text-xs font-semibold text-primary mb-2">{analysis.keyMetric}</p>
                {analysis.risk && (
                  <div className="flex items-start gap-2 text-xs text-foreground/80 border-t border-border/50 pt-2 mb-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-warning flex-shrink-0 mt-0.5" />
                    <span>{analysis.risk}</span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground italic">{analysis.projection}</p>
              </div>
            )}

            {/* Form score trend */}
            {formScoreChartData.length >= 2 && (
              <div className="glass rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-foreground">Form Score Trend</p>
                  <span className="ml-auto text-xs text-muted-foreground">Target &gt;85%</span>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={formScoreChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="workout" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `W${v}`} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${v}%`} width={36} domain={[0, 100]} />
                    <Tooltip formatter={(v: number) => [`${v}%`, "Form Score"]} labelFormatter={(l) => `Workout ${l}`}
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                    <Line type="monotone" dataKey={() => 85} stroke="hsl(var(--success))" strokeDasharray="4 4" strokeWidth={1} dot={false} name="Target" />
                    <Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 4, fill: "hsl(var(--primary))" }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Calories per workout */}
            {caloriesChartData.length >= 2 && (
              <div className="glass rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Zap className="h-4 w-4 text-warning" />
                  <p className="text-sm font-semibold text-foreground">Calories Per Workout</p>
                </div>
                <ResponsiveContainer width="100%" height={140}>
                  <BarChart data={caloriesChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="workout" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `W${v}`} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={32} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                    <Bar dataKey="kcal" fill="hsl(var(--primary))" name="Calories" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {workouts.length < 2 && (
              <div className="glass rounded-2xl p-8 text-center">
                <Activity className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">Not enough workouts yet for trend analysis</p>
                <p className="text-xs text-muted-foreground mt-1">Charts and AI insights appear after 2+ tracked workouts</p>
              </div>
            )}
          </TabsContent>

          {/* PLANS TAB */}
          <TabsContent value="plans" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-foreground">Workout Plans</h2>
              <Button onClick={() => setShowPlanForm(!showPlanForm)} className="gradient-primary text-primary-foreground" size="sm">
                <Plus className="h-4 w-4 mr-1" /> Assign Workout
              </Button>
            </div>

            {showPlanForm && (
              <div className="glass rounded-2xl p-5 border border-primary/20 bg-primary/5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Exercise</Label>
                    <select className="w-full border border-border rounded-lg px-3 py-2 bg-background text-foreground text-sm"
                      value={planExerciseId} onChange={(e) => setPlanExerciseId(e.target.value)}>
                      <option value="">Select exercise</option>
                      {exercises.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Frequency</Label>
                    <select className="w-full border border-border rounded-lg px-3 py-2 bg-background text-foreground text-sm"
                      value={planFrequency} onChange={(e) => setPlanFrequency(e.target.value)}>
                      {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Sets</Label>
                    <Input type="number" value={planSets} onChange={(e) => setPlanSets(Number(e.target.value))} min={1} max={10} />
                  </div>
                  <div className="space-y-2">
                    <Label>Reps</Label>
                    <Input type="number" value={planReps} onChange={(e) => setPlanReps(Number(e.target.value))} min={1} max={50} />
                  </div>
                </div>
                <Textarea placeholder="Coaching cues for this exercise — tempo, depth, what to focus on..." value={planNotes} onChange={(e) => setPlanNotes(e.target.value)} />
                <Button onClick={savePlan} disabled={!planExerciseId} className="gradient-primary text-primary-foreground">
                  <Save className="h-4 w-4 mr-1" />
                  Assign Plan
                </Button>
              </div>
            )}

            {plans.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center">
                <p className="text-muted-foreground">No workout plans assigned yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {plans.map((plan) => (
                  <div key={plan.id} className={`glass rounded-2xl p-5 ${plan.active ? "" : "opacity-50"}`}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-display font-semibold text-foreground">{plan.exercise_name}</p>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${plan.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                        {plan.active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>{plan.sets} sets × {plan.rep_count} reps</span>
                      <span>{plan.frequency}</span>
                    </div>
                    {plan.notes && <p className="text-xs text-muted-foreground mt-2">{plan.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* NUTRITION TAB */}
          <TabsContent value="nutrition" className="space-y-6">
            <div className="glass rounded-2xl p-5">
              <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Pill className="h-4 w-4 text-primary" /> Recommend a Supplement or Food
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input
                    placeholder="Creatine monohydrate"
                    value={recName}
                    onChange={(e) => setRecName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Link (optional — defaults to an Amazon search)</Label>
                  <Input
                    placeholder="https://..."
                    value={recLink}
                    onChange={(e) => setRecLink(e.target.value)}
                  />
                </div>
              </div>
              <Textarea
                placeholder="Why you're recommending this — dosage, timing, what it'll help with..."
                value={recNote}
                onChange={(e) => setRecNote(e.target.value)}
                className="mb-3"
              />
              <Button onClick={saveRecommendation} disabled={!recName.trim()} className="gradient-primary text-primary-foreground" size="sm">
                <Save className="h-4 w-4 mr-1" />
                Send to Client
              </Button>
            </div>

            <div className="glass rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-border/50">
                <p className="text-sm font-semibold text-foreground">Sent Recommendations</p>
              </div>
              {recommendations.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">Nothing sent yet</div>
              ) : (
                <div className="divide-y divide-border/50 max-h-[400px] overflow-y-auto">
                  {recommendations.map((r) => (
                    <div key={r.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground">{r.name}</p>
                        {r.note && <p className="text-xs text-muted-foreground mt-0.5">{r.note}</p>}
                        <p className="text-xs text-muted-foreground/70 mt-1">
                          {new Date(r.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <a
                        href={r.link || `https://www.amazon.com/s?k=${encodeURIComponent(r.name)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 flex-shrink-0"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Link
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* NOTES TAB */}
          <TabsContent value="notes" className="space-y-6">
            {/* Add note */}
            <div className="glass rounded-2xl p-5">
              <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary" /> Add Coach Note
              </p>
              <Textarea
                placeholder="Squat depth is improving fast — cue knee tracking next session and consider adding load..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="mb-3"
              />
              <div className="flex items-center gap-3 flex-wrap">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={noteFlagged} onChange={(e) => setNoteFlagged(e.target.checked)} className="rounded" />
                  <Flag className="h-3.5 w-3.5 text-warning" /> Highlight for follow-up
                </label>
                <Button onClick={saveNote} disabled={!newNote.trim()} className="ml-auto gradient-primary text-primary-foreground" size="sm">
                  <Save className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            </div>

            {/* Notes list */}
            <div className="glass rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-border/50">
                <p className="text-sm font-semibold text-foreground">Coach Notes</p>
              </div>
              {notes.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">No notes yet</div>
              ) : (
                <div className="divide-y divide-border/50 max-h-[400px] overflow-y-auto">
                  {notes.map((n) => (
                    <div key={n.id} className="p-4">
                      <div className="flex items-center gap-2 mb-1">
                        {n.flagged && <Flag className="h-3.5 w-3.5 text-warning" />}
                        <span className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-sm text-foreground">{n.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* WORKOUTS TAB */}
          <TabsContent value="workouts" className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Workout History</h2>
            {workouts.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center">
                <Activity className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No workouts logged yet</p>
              </div>
            ) : (
              <div className="glass rounded-2xl overflow-hidden">
                <div className="divide-y divide-border/50 max-h-[600px] overflow-y-auto">
                  {workouts.map((w) => (
                    <WorkoutRow_ key={w.id} w={w} />
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </CoachLayout>
  );
}
