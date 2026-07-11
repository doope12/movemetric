// Supabase-backed data layer for MoveMetric. Replaces the old localStorage-only
// src/lib/localData.ts now that the app has real accounts.

import { supabase } from "@/lib/supabaseClient";

export interface WorkoutRow {
  id: string;
  exercise_id: string;
  exercise_name: string;
  reps: number;
  form_issues: number;
  max_angle: number;
  avg_angle: number;
  duration: number;
  form_score: number;
  balance_index: number | null;
  fatigue_events: number;
  calories: number;
  muscle_groups: string[];
  angle_history: number[];
  error_timestamps: number[];
  error_messages: string[];
  recording_url: string | null;
  created_at: string;
}

export type FitnessGoal =
  | "Lose Weight"
  | "Build Muscle"
  | "Powerlifting"
  | "Bodybuilding"
  | "Athletic Performance"
  | "General Fitness";

export interface Profile {
  full_name: string;
  avatar_url: string | null;
  age: number | null;
  gender: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  fitness_level: "Beginner" | "Intermediate" | "Advanced" | null;
  experience: string | null;
  gym_access: boolean;
  home_equipment: string[];
  primary_goal: FitnessGoal | null;
  coach_bio: string | null;
}

export interface CheckIn {
  id: string;
  energy: number;
  sleep_hours: number;
  soreness: number;
  duration_min: number;
  goal_today: string;
  created_at: string;
}

export interface WorkoutPlan {
  id: string;
  client_id: string;
  exercise_id: string;
  exercise_name: string;
  sets: number;
  rep_count: number;
  frequency: string;
  active: boolean;
  notes: string;
  created_at: string;
}

export interface CoachNote {
  id: string;
  client_id: string;
  workout_id: string | null;
  note: string;
  flagged: boolean;
  created_at: string;
}

export interface ClientSummary {
  client_id: string;
  full_name: string;
  linked_at: string;
}

export interface WeightEntry {
  date: string;
  weight_kg: number;
}

export interface CoachDirectoryEntry {
  id: string;
  full_name: string;
  coach_bio: string | null;
}

export interface MyCoachLink {
  linkId: string;
  status: "pending" | "accepted" | "declined" | "unlinked";
  coach: CoachDirectoryEntry;
}

export interface PendingRequest {
  linkId: string;
  requested_at: string;
  user: { id: string; full_name: string };
}

export interface CoachRecommendation {
  id: string;
  coach_id: string;
  user_id: string;
  name: string;
  note: string | null;
  link: string | null;
  created_at: string;
}

async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

// ---- Public stats (Landing page, no auth required) ----

export async function getPublicStats(): Promise<{ total_users: number; total_workouts: number }> {
  const { data, error } = await supabase.rpc("get_public_stats").single();
  if (error) throw new Error(error.message);
  return data as { total_users: number; total_workouts: number };
}

// ---- Onboarding ----

export async function isOnboarded(): Promise<boolean> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from("profiles").select("onboarded").eq("id", userId).single();
  if (error) throw new Error(error.message);
  return !!data?.onboarded;
}

export async function setOnboarded(): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("profiles").update({ onboarded: true }).eq("id", userId);
  if (error) throw new Error(error.message);
}

// ---- Profile ----

const DEFAULT_PROFILE: Profile = {
  full_name: "Athlete",
  avatar_url: null,
  age: null,
  gender: null,
  height_cm: null,
  weight_kg: null,
  fitness_level: null,
  experience: null,
  gym_access: false,
  home_equipment: [],
  primary_goal: null,
  coach_bio: null,
};

export async function getProfile(): Promise<Profile> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (error) throw new Error(error.message);
  return { ...DEFAULT_PROFILE, ...data };
}

export async function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return { ...DEFAULT_PROFILE, ...data };
}

// ---- Workouts ----

export async function getWorkouts(): Promise<WorkoutRow[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("workouts")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getWorkoutById(id: string): Promise<WorkoutRow | null> {
  const { data, error } = await supabase.from("workouts").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function saveWorkout(
  data: Omit<WorkoutRow, "id" | "created_at">,
  id?: string
): Promise<WorkoutRow> {
  const userId = await requireUserId();
  const { data: row, error } = await supabase
    .from("workouts")
    .insert({ ...data, ...(id ? { id } : {}), user_id: userId })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return row;
}

export async function deleteWorkout(id: string): Promise<void> {
  const { error } = await supabase.from("workouts").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---- Workout video storage ----

const VIDEO_BUCKET = "workout-videos";

function extensionForMimeType(mimeType: string): string {
  if (mimeType.includes("mp4")) return "mp4";
  return "webm";
}

/** Uploads a recorded workout video and returns its storage path (not a playable URL). */
export async function uploadWorkoutVideo(workoutId: string, blob: Blob): Promise<string> {
  const userId = await requireUserId();
  const path = `${userId}/${workoutId}.${extensionForMimeType(blob.type)}`;
  const { error } = await supabase.storage
    .from(VIDEO_BUCKET)
    .upload(path, blob, { contentType: blob.type || "video/webm", upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

/** Resolves a stored video path into a temporary playable URL. */
export async function getSignedVideoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(VIDEO_BUCKET).createSignedUrl(path, 3600);
  if (error) throw new Error(error.message);
  return data?.signedUrl ?? null;
}

// ---- Pre-workout check-ins ----

export async function getCheckIns(): Promise<CheckIn[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("check_ins")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function saveCheckIn(data: Omit<CheckIn, "id" | "created_at">): Promise<CheckIn> {
  const userId = await requireUserId();
  const { data: row, error } = await supabase
    .from("check_ins")
    .insert({ ...data, user_id: userId })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return row;
}

export async function getTodayCheckIn(): Promise<CheckIn | null> {
  const all = await getCheckIns();
  const latest = all[0];
  if (!latest) return null;
  return new Date(latest.created_at).toDateString() === new Date().toDateString() ? latest : null;
}

// ---- Body weight log ----

export async function getWeightLog(): Promise<WeightEntry[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("weight_log")
    .select("date, weight_kg")
    .eq("user_id", userId)
    .order("date", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function logWeight(weight_kg: number): Promise<void> {
  const userId = await requireUserId();
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await supabase
    .from("weight_log")
    .upsert({ user_id: userId, date: today, weight_kg }, { onConflict: "user_id,date" });
  if (error) throw new Error(error.message);
  await updateProfile({ weight_kg });
}

// ---- Coach directory & linking (user side) ----

export async function getCoachDirectory(): Promise<CoachDirectoryEntry[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, coach_bio")
    .eq("role", "coach");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function requestCoach(coachId: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from("coach_links")
    .insert({ coach_id: coachId, user_id: userId, status: "pending" });
  if (error) throw new Error(error.message);
}

export async function getMyCoachLink(): Promise<MyCoachLink | null> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("coach_links")
    .select("id, status, coach:coach_id(id, full_name, coach_bio)")
    .eq("user_id", userId)
    .neq("status", "unlinked")
    .order("requested_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || !data.coach) return null;
  const coach = Array.isArray(data.coach) ? data.coach[0] : data.coach;
  return { linkId: data.id, status: data.status, coach };
}

export async function unlinkMyCoach(linkId: string): Promise<void> {
  const { error } = await supabase.from("coach_links").update({ status: "unlinked" }).eq("id", linkId);
  if (error) throw new Error(error.message);
}

// ---- Coach side ----

export async function getPendingRequests(): Promise<PendingRequest[]> {
  const coachId = await requireUserId();
  const { data, error } = await supabase
    .from("coach_links")
    .select("id, requested_at, user:user_id(id, full_name)")
    .eq("coach_id", coachId)
    .eq("status", "pending")
    .order("requested_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? [])
    .map((r: any) => ({
      linkId: r.id,
      requested_at: r.requested_at,
      user: Array.isArray(r.user) ? r.user[0] : r.user,
    }))
    .filter((r): r is PendingRequest => !!r.user);
}

export async function respondToRequest(linkId: string, accept: boolean): Promise<void> {
  const { error } = await supabase
    .from("coach_links")
    .update({ status: accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
    .eq("id", linkId);
  if (error) throw new Error(error.message);
}

export async function getCoachClients(): Promise<ClientSummary[]> {
  const coachId = await requireUserId();
  const { data, error } = await supabase
    .from("coach_links")
    .select("responded_at, requested_at, user:user_id(id, full_name)")
    .eq("coach_id", coachId)
    .eq("status", "accepted");
  if (error) throw new Error(error.message);
  return (data ?? [])
    .map((r: any) => {
      const user = Array.isArray(r.user) ? r.user[0] : r.user;
      if (!user) return null;
      return {
        client_id: user.id,
        full_name: user.full_name,
        linked_at: r.responded_at ?? r.requested_at,
      };
    })
    .filter((c): c is ClientSummary => !!c);
}

export async function unlinkClient(clientId: string): Promise<void> {
  const coachId = await requireUserId();
  const { error } = await supabase
    .from("coach_links")
    .update({ status: "unlinked" })
    .eq("coach_id", coachId)
    .eq("user_id", clientId);
  if (error) throw new Error(error.message);
}

export async function getClientProfile(clientId: string): Promise<{ full_name: string } | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", clientId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function getClientWorkouts(clientId: string): Promise<WorkoutRow[]> {
  const { data, error } = await supabase
    .from("workouts")
    .select("*")
    .eq("user_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

// ---- Workout plans / coach notes ----

export async function getPlans(clientId: string): Promise<WorkoutPlan[]> {
  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .eq("user_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((p: any) => ({
    id: p.id,
    client_id: p.user_id,
    exercise_id: p.exercise_id,
    exercise_name: p.exercise_name,
    sets: p.sets,
    rep_count: p.rep_count,
    frequency: p.frequency,
    active: p.active,
    notes: p.notes,
    created_at: p.created_at,
  }));
}

export async function addPlan(
  data: Omit<WorkoutPlan, "id" | "created_at" | "active">
): Promise<WorkoutPlan> {
  const coachId = await requireUserId();
  const { data: row, error } = await supabase
    .from("plans")
    .insert({
      coach_id: coachId,
      user_id: data.client_id,
      exercise_id: data.exercise_id,
      exercise_name: data.exercise_name,
      sets: data.sets,
      rep_count: data.rep_count,
      frequency: data.frequency,
      notes: data.notes,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return {
    id: row.id,
    client_id: row.user_id,
    exercise_id: row.exercise_id,
    exercise_name: row.exercise_name,
    sets: row.sets,
    rep_count: row.rep_count,
    frequency: row.frequency,
    active: row.active,
    notes: row.notes,
    created_at: row.created_at,
  };
}

export async function getCoachNotes(clientId: string): Promise<CoachNote[]> {
  const { data, error } = await supabase
    .from("coach_notes")
    .select("*")
    .eq("user_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((n: any) => ({
    id: n.id,
    client_id: n.user_id,
    workout_id: n.workout_id,
    note: n.note,
    flagged: n.flagged,
    created_at: n.created_at,
  }));
}

export async function addCoachNote(data: Omit<CoachNote, "id" | "created_at">): Promise<CoachNote> {
  const coachId = await requireUserId();
  const { data: row, error } = await supabase
    .from("coach_notes")
    .insert({
      coach_id: coachId,
      user_id: data.client_id,
      workout_id: data.workout_id,
      note: data.note,
      flagged: data.flagged,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return {
    id: row.id,
    client_id: row.user_id,
    workout_id: row.workout_id,
    note: row.note,
    flagged: row.flagged,
    created_at: row.created_at,
  };
}

// ---- Coach-assigned supplement/food recommendations ----

export async function getCoachRecommendations(clientId: string): Promise<CoachRecommendation[]> {
  const { data, error } = await supabase
    .from("coach_recommendations")
    .select("*")
    .eq("user_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function addCoachRecommendation(
  data: Omit<CoachRecommendation, "id" | "coach_id" | "created_at">
): Promise<CoachRecommendation> {
  const coachId = await requireUserId();
  const { data: row, error } = await supabase
    .from("coach_recommendations")
    .insert({
      coach_id: coachId,
      user_id: data.user_id,
      name: data.name,
      note: data.note,
      link: data.link,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return row;
}

export async function getMyRecommendations(): Promise<CoachRecommendation[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("coach_recommendations")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}