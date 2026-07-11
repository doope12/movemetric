import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Activity,
  AlertTriangle,
  Clock,
  Zap,
  CheckCircle2,
  Target,
  RotateCcw,
  Trash2,
  Play,
  Pause,
  Video,
  VideoOff,
  ChevronRight,
  SkipForward,
  Flame,
  Scale,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { getWorkoutById, deleteWorkout, getSignedVideoUrl, WorkoutRow } from "@/lib/db";
import { generateWorkoutInsight, WorkoutInsight } from "@/lib/aiCoach";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from "recharts";

interface Props {
  sessionId: string | null;
  onClose: () => void;
  onDeleted?: (id: string) => void;
}

function formatTime(s: number) {
  return `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
}

/** Detect fatigue onset index using rolling velocity-variance window */
function detectFatigueOnsetIndex(angles: number[]): number | null {
  if (angles.length < 30) return null;
  const window = 20;
  const threshold = 18;
  for (let i = window; i < angles.length - window; i++) {
    const slice = angles.slice(i, i + window);
    const velocities = slice.map((v, j) => (j > 0 ? Math.abs(v - slice[j - 1]) : 0)).slice(1);
    const mean = velocities.reduce((a, b) => a + b, 0) / velocities.length;
    const variance = velocities.reduce((a, b) => a + (b - mean) ** 2, 0) / velocities.length;
    if (variance > threshold) return i;
  }
  return null;
}

/** Downsample array to max N points, keeping sinusoidal shape */
function downsample(arr: number[], max: number): number[] {
  if (arr.length <= max) return arr;
  const step = arr.length / max;
  return Array.from({ length: max }, (_, i) => arr[Math.round(i * step)]);
}

// Custom dot to mark form-fix frames
const ErrorDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!payload?.isError) return null;
  return <circle cx={cx} cy={cy} r={5} fill="hsl(var(--destructive))" stroke="hsl(var(--card))" strokeWidth={1.5} />;
};

export default function SessionDetailSheet({ sessionId, onClose, onDeleted }: Props) {
  const [session, setSession] = useState<WorkoutRow | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  // Replay state
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [pausedAtError, setPausedAtError] = useState<number | null>(null);
  const [dismissedErrors, setDismissedErrors] = useState<Set<number>>(new Set());
  const videoRef = useRef<HTMLVideoElement>(null);
  const suppressPauseRef = useRef(false);

  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setVideoUrl(null);
      return;
    }
    setPausedAtError(null);
    setDismissedErrors(new Set());
    setPlaying(false);
    setCurrentTime(0);
    setVideoUrl(null);
    let cancelled = false;
    getWorkoutById(sessionId).then((row) => {
      if (cancelled) return;
      setSession(row);
      if (row?.recording_url) {
        getSignedVideoUrl(row.recording_url)
          .then((url) => { if (!cancelled) setVideoUrl(url); })
          .catch(() => { if (!cancelled) setVideoUrl(null); });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const errorTimestamps: number[] = Array.isArray(session?.error_timestamps)
    ? session!.error_timestamps
    : [];
  const errorMessages: string[] = Array.isArray(session?.error_messages)
    ? session!.error_messages
    : [];

  // Local AI Coach breakdown from the stored workout row
  const insight: WorkoutInsight | null = useMemo(() => {
    if (!session) return null;
    return generateWorkoutInsight({
      exerciseId: session.exercise_id,
      reps: session.reps,
      formIssues: session.form_issues,
      formScore: session.form_score,
      balanceIndex: session.balance_index ?? 0,
      fatigueEvents: session.fatigue_events,
      duration: session.duration,
      errorMessages: errorMessages,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Watch video time and pause at form-fix timestamps
  const handleTimeUpdate = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || suppressPauseRef.current) return;
    const t = vid.currentTime;
    setCurrentTime(t);

    for (let i = 0; i < errorTimestamps.length; i++) {
      if (!dismissedErrors.has(i) && t >= errorTimestamps[i] - 0.1 && t < errorTimestamps[i] + 0.5) {
        vid.pause();
        setPlaying(false);
        setPausedAtError(i);
        return;
      }
    }
  }, [errorTimestamps, dismissedErrors]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play();
      setPlaying(true);
    } else {
      vid.pause();
      setPlaying(false);
    }
  };

  const dismissAndContinue = (idx: number) => {
    setDismissedErrors((prev) => new Set([...prev, idx]));
    setPausedAtError(null);
    const vid = videoRef.current;
    if (vid) {
      suppressPauseRef.current = true;
      vid.currentTime = errorTimestamps[idx] + 0.6;
      setTimeout(() => { suppressPauseRef.current = false; }, 300);
      vid.play();
      setPlaying(true);
    }
  };

  const seekToError = (ts: number, idx: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    suppressPauseRef.current = true;
    vid.currentTime = Math.max(0, ts - 0.5);
    setTimeout(() => { suppressPauseRef.current = false; }, 300);
    setDismissedErrors((prev) => {
      const next = new Set(prev);
      next.delete(idx);
      return next;
    });
    vid.pause();
    setPlaying(false);
    setPausedAtError(null);
  };

  const handleDelete = () => {
    if (!session) return;
    deleteWorkout(session.id);
    onDeleted?.(session.id);
    onClose();
  };

  // Build chart data
  const rawAngles = Array.isArray(session?.angle_history) ? session!.angle_history : [];
  const chartAngles = downsample(rawAngles, 300);
  const secondsPerSample = session && rawAngles.length > 0
    ? session.duration / rawAngles.length
    : 0.033;
  const samplesPerDisplayPt = rawAngles.length / Math.max(chartAngles.length, 1);

  const errorSecSet = new Set(errorTimestamps.map((t) => Math.round(t)));

  const chartData = chartAngles.map((val, i) => {
    const sec = parseFloat((i * secondsPerSample * samplesPerDisplayPt).toFixed(1));
    const isError = errorSecSet.has(Math.round(sec));
    return { t: sec, angle: Math.round(val), isError };
  });

  const fatigueOnsetIdx = rawAngles.length > 0 ? detectFatigueOnsetIndex(rawAngles) : null;
  const fatigueOnsetSec = fatigueOnsetIdx != null
    ? parseFloat((fatigueOnsetIdx * secondsPerSample).toFixed(1))
    : null;

  const scoreColor =
    (session?.form_score ?? 0) >= 85 ? "text-success"
    : (session?.form_score ?? 0) >= 65 ? "text-warning"
    : "text-destructive";

  const balanceVal = session?.balance_index != null ? parseFloat(String(session.balance_index)) : null;
  const balanceColor = balanceVal == null ? "text-muted-foreground" : balanceVal < 10 ? "text-success" : balanceVal < 20 ? "text-warning" : "text-destructive";

  const hasRecording = !!session?.recording_url;
  const videoReady = !!videoUrl;
  const videoDuration = session?.duration ?? 0;

  return (
    <AnimatePresence>
      {sessionId && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border rounded-t-3xl shadow-elevated max-h-[92vh] overflow-y-auto"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-border" />
            </div>

            <div className="px-5 pb-8 pt-2">
              {/* Header */}
              <div className="flex items-start justify-between mb-5">
                <div>
                  <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1">Workout Detail</p>
                  <h2 className="font-display text-xl font-bold text-foreground">
                    {session?.exercise_name ?? "—"}
                  </h2>
                  {session && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(session.created_at).toLocaleDateString("en-US", {
                        weekday: "short", month: "short", day: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </p>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl hover:bg-muted/40 transition-colors text-muted-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {!session && (
                <p className="text-sm text-muted-foreground py-8 text-center">Workout not found.</p>
              )}

              {session && (
                <>
                  {/* Top metrics row */}
                  <div className="grid grid-cols-4 gap-2 mb-5">
                    {[
                      { icon: Target, label: "Form Score", value: `${session.form_score}%`, color: scoreColor, bg: "bg-primary/10" },
                      { icon: CheckCircle2, label: "Reps", value: session.reps, color: "text-success", bg: "bg-success/10" },
                      { icon: AlertTriangle, label: "Form Fixes", value: session.form_issues, color: session.form_issues === 0 ? "text-success" : session.form_issues <= 3 ? "text-warning" : "text-destructive", bg: session.form_issues === 0 ? "bg-success/10" : "bg-warning/10" },
                      { icon: Clock, label: "Duration", value: formatTime(session.duration), color: "text-info", bg: "bg-info/10" },
                    ].map((m) => (
                      <div key={m.label} className="glass rounded-xl p-3 text-center">
                        <div className={`${m.bg} rounded-lg p-1.5 w-fit mx-auto mb-1.5`}>
                          <m.icon className={`h-3.5 w-3.5 ${m.color}`} />
                        </div>
                        <p className={`font-display text-base font-bold ${m.color}`}>{m.value}</p>
                        <p className="text-xs text-muted-foreground">{m.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Performance metrics */}
                  <div className="grid grid-cols-3 gap-2 mb-5">
                    <div className="glass rounded-xl p-3">
                      <div className="flex items-center gap-1 mb-0.5">
                        <Scale className="h-3 w-3 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">Balance</p>
                      </div>
                      <p className={`font-display text-lg font-bold ${balanceColor}`}>
                        {balanceVal != null && balanceVal > 0 ? `${balanceVal.toFixed(1)}%` : "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">lower is better</p>
                    </div>
                    <div className="glass rounded-xl p-3">
                      <div className="flex items-center gap-1 mb-0.5">
                        <Flame className="h-3 w-3 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">Calories</p>
                      </div>
                      <p className="font-display text-lg font-bold text-primary">{session.calories ?? 0}</p>
                      <p className="text-xs text-muted-foreground">kcal burned</p>
                    </div>
                    <div className="glass rounded-xl p-3">
                      <div className="flex items-center gap-1 mb-0.5">
                        <Activity className="h-3 w-3 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">Range</p>
                      </div>
                      <p className="font-display text-lg font-bold text-foreground">{session.max_angle}°</p>
                      <p className="text-xs text-muted-foreground">avg {session.avg_angle}°</p>
                    </div>
                  </div>

                  {/* Muscles trained */}
                  {(session.muscle_groups?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-2 mb-5">
                      {session.muscle_groups.map((g) => (
                        <span
                          key={g}
                          className="text-xs font-semibold px-3 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Angle movement chart */}
                  {chartData.length > 5 && (
                    <div className="glass rounded-2xl p-4 mb-5">
                      <div className="flex items-center gap-2 mb-1">
                        <Activity className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold text-foreground">Movement Over Time</p>
                        {fatigueOnsetSec != null && (
                          <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-warning">
                            <Zap className="h-3 w-3" />
                            Fatigue ~{formatTime(Math.round(fatigueOnsetSec))}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mb-3">
                        Each peak = one rep's top; each valley = the bottom.
                        {errorTimestamps.length > 0 && (
                          <> <span className="text-destructive font-medium">● Red dots</span> = form fixes.</>
                        )}
                        {fatigueOnsetSec != null && (
                          <> <span className="text-warning font-medium">⚡ Yellow line</span> = fatigue onset.</>
                        )}
                      </p>
                      <ResponsiveContainer width="100%" height={160}>
                        <LineChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: -10 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
                          <XAxis
                            dataKey="t"
                            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                            tickFormatter={(v) => `${v}s`}
                            interval="preserveStartEnd"
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                            tickFormatter={(v) => `${v}°`}
                            width={32}
                            domain={["auto", "auto"]}
                          />
                          <Tooltip
                            formatter={(v: number, _: string, entry: any) => [
                              `${v}° ${entry.payload?.isError ? "⚠ Form fix" : ""}`,
                              "Angle",
                            ]}
                            labelFormatter={(l) => `${l}s`}
                            contentStyle={{
                              background: "hsl(var(--card))",
                              border: "1px solid hsl(var(--border))",
                              borderRadius: "8px",
                              fontSize: "11px",
                            }}
                          />
                          {fatigueOnsetSec != null && (
                            <ReferenceLine
                              x={fatigueOnsetSec}
                              stroke="hsl(var(--warning))"
                              strokeDasharray="4 3"
                              strokeWidth={2}
                              label={{
                                value: "⚡ Fatigue",
                                position: "top",
                                fontSize: 10,
                                fill: "hsl(var(--warning))",
                              }}
                            />
                          )}
                          {errorTimestamps.map((t, i) => (
                            <ReferenceLine
                              key={i}
                              x={parseFloat(t.toFixed(1))}
                              stroke="hsl(var(--destructive))"
                              strokeDasharray="2 4"
                              strokeWidth={1.5}
                              strokeOpacity={0.7}
                            />
                          ))}
                          <Line
                            type="monotone"
                            dataKey="angle"
                            stroke="hsl(var(--primary))"
                            strokeWidth={1.5}
                            dot={<ErrorDot />}
                            activeDot={{ r: 4, fill: "hsl(var(--primary))" }}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                      {fatigueOnsetSec != null && (
                        <p className="text-xs text-muted-foreground mt-2">
                          Movement consistency dropped at <span className="font-semibold text-warning">{formatTime(Math.round(fatigueOnsetSec))}</span>. Form quality tends to slip after that point — worth ending the set earlier next time.
                        </p>
                      )}
                    </div>
                  )}

                  {/* AI Coach breakdown */}
                  {insight && (
                    <div className="glass rounded-2xl p-4 mb-5 border border-primary/20 bg-primary/5">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="gradient-primary rounded-lg p-1.5">
                          <Sparkles className="h-4 w-4 text-primary-foreground" />
                        </div>
                        <p className="text-xs font-bold text-foreground uppercase tracking-wider">AI Coach Breakdown</p>
                      </div>
                      <div className="space-y-3">
                        <p className="text-sm font-semibold text-foreground leading-snug">{insight.headline}</p>

                        {insight.strengths.length > 0 && (
                          <div>
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <ThumbsUp className="h-3.5 w-3.5 text-success" />
                              <p className="text-xs font-bold text-success uppercase tracking-wider">What you crushed</p>
                            </div>
                            <ul className="space-y-1">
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
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                              <p className="text-xs font-bold text-warning uppercase tracking-wider">Level-up notes</p>
                            </div>
                            <ul className="space-y-1">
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
                          <div className="border-t border-border/50 pt-2.5">
                            <div className="flex items-center gap-1.5 mb-1">
                              <Target className="h-3.5 w-3.5 text-primary" />
                              <p className="text-xs font-bold text-primary uppercase tracking-wider">Next workout focus</p>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed">{insight.focus}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ===== WORKOUT REPLAY PLAYER ===== */}
                  {hasRecording && !videoReady ? (
                    <div className="glass rounded-xl p-3 mb-5 flex items-center gap-2 text-muted-foreground">
                      <Video className="h-4 w-4 flex-shrink-0 animate-pulse" />
                      <p className="text-xs">Loading video...</p>
                    </div>
                  ) : videoReady ? (
                    <div className="glass rounded-2xl p-4 mb-5">
                      <div className="flex items-center gap-2 mb-3">
                        <Video className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold text-foreground">Workout Replay</p>
                        {errorTimestamps.length > 0 && (
                          <span className="ml-auto text-xs text-muted-foreground flex items-center gap-1">
                            <span className="inline-block w-2 h-2 rounded-full bg-destructive" />
                            Pauses at {errorTimestamps.length} form fix{errorTimestamps.length !== 1 ? "es" : ""}
                          </span>
                        )}
                      </div>

                      {/* Video */}
                      <div className="relative rounded-xl overflow-hidden bg-foreground aspect-video mb-3">
                        <video
                          ref={videoRef}
                          src={videoUrl!}
                          className="w-full h-full object-cover"
                          onTimeUpdate={handleTimeUpdate}
                          onEnded={() => setPlaying(false)}
                          playsInline
                        />

                        {/* Form-fix pause overlay */}
                        <AnimatePresence>
                          {pausedAtError !== null && (
                            <motion.div
                              key="error-overlay"
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 10 }}
                              className="absolute inset-0 flex items-end p-3"
                            >
                              <div className="w-full max-h-full overflow-y-auto bg-card/95 backdrop-blur-md rounded-2xl p-4 border border-destructive/30 shadow-elevated">
                                <div className="flex items-center gap-2 mb-2">
                                  <div className="bg-destructive/20 rounded-lg p-1">
                                    <AlertTriangle className="h-4 w-4 text-destructive" />
                                  </div>
                                  <div>
                                    <p className="text-xs font-bold text-destructive uppercase tracking-wider">Form Fix</p>
                                    <p className="text-xs text-muted-foreground">at {formatTime(errorTimestamps[pausedAtError])}</p>
                                  </div>
                                  <span className="ml-auto text-xs text-muted-foreground">
                                    {pausedAtError + 1}/{errorTimestamps.length}
                                  </span>
                                </div>

                                <p className="text-sm font-semibold text-foreground mb-3 leading-snug">
                                  {errorMessages[pausedAtError] ?? "Form deviation detected"}
                                </p>

                                <button
                                  onClick={() => dismissAndContinue(pausedAtError)}
                                  className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl py-2.5 text-xs font-semibold hover:opacity-90 transition-opacity"
                                >
                                  <SkipForward className="h-3.5 w-3.5" />
                                  Continue
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Play/Pause button — only show when not paused at a form fix */}
                        {pausedAtError === null && (
                          <button
                            onClick={togglePlay}
                            className="absolute inset-0 flex items-center justify-center bg-foreground/20 hover:bg-foreground/30 transition-colors group"
                          >
                            <div className="bg-card/80 rounded-full p-3 backdrop-blur-sm group-hover:scale-110 transition-transform">
                              {playing ? (
                                <Pause className="h-6 w-6 text-foreground" />
                              ) : (
                                <Play className="h-6 w-6 text-foreground ml-0.5" />
                              )}
                            </div>
                          </button>
                        )}
                      </div>

                      {/* Scrub slider with form-fix markers */}
                      {videoDuration > 0 && (
                        <div className="mb-3">
                          <div className="relative">
                            <div className="relative h-3 mb-1">
                              {errorTimestamps.map((t, i) => (
                                <button
                                  key={i}
                                  onClick={() => seekToError(t, i)}
                                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-destructive border-2 border-card hover:scale-150 transition-transform z-10"
                                  style={{ left: `${(t / videoDuration) * 100}%` }}
                                  title={`Form fix at ${formatTime(t)}: ${errorMessages[i] ?? ""}`}
                                />
                              ))}
                            </div>
                            <Slider
                              min={0}
                              max={videoDuration}
                              step={0.1}
                              value={[currentTime]}
                              onValueChange={([val]) => {
                                const vid = videoRef.current;
                                if (!vid) return;
                                suppressPauseRef.current = true;
                                vid.currentTime = val;
                                setCurrentTime(val);
                                setTimeout(() => { suppressPauseRef.current = false; }, 300);
                              }}
                              className="w-full"
                            />
                          </div>
                          <div className="flex justify-between text-xs text-muted-foreground mt-1">
                            <span>{formatTime(Math.floor(currentTime))}</span>
                            <span>{formatTime(videoDuration)}</span>
                          </div>
                        </div>
                      )}

                      {/* Form-fix list for quick navigation */}
                      {errorTimestamps.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Jump to form fix</p>
                          {errorTimestamps.map((t, i) => (
                            <button
                              key={i}
                              onClick={() => seekToError(t, i)}
                              className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted/30 transition-colors text-left group"
                            >
                              <span className="text-xs font-mono font-bold text-destructive bg-destructive/10 rounded-lg px-2 py-1 flex-shrink-0">
                                {formatTime(t)}
                              </span>
                              <span className="text-xs text-foreground/80 flex-1 leading-snug truncate">
                                {errorMessages[i] ?? "Form fix"}
                              </span>
                              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-muted-foreground flex-shrink-0" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="glass rounded-xl p-3 mb-5 flex items-center gap-2 text-muted-foreground">
                      <VideoOff className="h-4 w-4 flex-shrink-0" />
                      <p className="text-xs">No video was recorded for this workout.</p>
                    </div>
                  )}

                  {/* Fatigue summary */}
                  <div className="glass rounded-xl p-4 mb-6 flex items-start gap-3">
                    <Zap className={`h-4 w-4 flex-shrink-0 mt-0.5 ${session.fatigue_events === 0 ? "text-success" : "text-warning"}`} />
                    <div>
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-0.5">Fatigue</p>
                      <p className={`text-sm font-semibold ${session.fatigue_events === 0 ? "text-success" : "text-warning"}`}>
                        {session.fatigue_events === 0
                          ? "No breakdowns — clean workout"
                          : `${session.fatigue_events} breakdown${session.fatigue_events !== 1 ? "s" : ""} detected`}
                      </p>
                      {session.fatigue_events > 0 && fatigueOnsetSec != null && (
                        <p className="text-xs text-muted-foreground mt-1">
                          First onset at {formatTime(Math.round(fatigueOnsetSec))}. Consider trimming volume or adding rest between sets.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1" onClick={onClose}>
                      <RotateCcw className="h-4 w-4 mr-2" />
                      Close
                    </Button>
                    <Button
                      variant="outline"
                      className="border-destructive/30 text-destructive hover:bg-destructive/10"
                      onClick={handleDelete}
                    >
                      <Trash2 className="h-4 w-4 mr-1.5" />
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
