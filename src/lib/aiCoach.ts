// MoveMetric local AI coach.
// Runs entirely in the browser — no backend needed. Each function mirrors the
// request/response shape of the old Supabase edge functions, so wiring real
// LLM-backed endpoints later is a drop-in swap.

import { WorkoutRow, Profile, CheckIn, FitnessGoal } from "@/lib/db";
import { exercises, getExercise } from "@/lib/exercises";

// ---- Calories ----

/** MET-based calorie estimate. calories = MET * kg * hours */
export function estimateCalories(
  exerciseId: string,
  durationSec: number,
  weightKg: number | null
): number {
  const met = getExercise(exerciseId)?.met ?? 5;
  const kg = weightKg ?? 75;
  return Math.max(1, Math.round(met * kg * (durationSec / 3600)));
}

// ---- Post-workout insight (was: session-insight edge function) ----

export interface WorkoutInsight {
  headline: string;
  strengths: string[];
  corrections: string[];
  focus: string;
}

export function generateWorkoutInsight(data: {
  exerciseId: string;
  reps: number;
  formIssues: number;
  formScore: number;
  balanceIndex: number;
  fatigueEvents: number;
  duration: number;
  errorMessages?: string[];
}): WorkoutInsight {
  const ex = getExercise(data.exerciseId);
  const name = ex?.name ?? "this exercise";
  const strengths: string[] = [];
  const corrections: string[] = [];

  if (data.formScore >= 85) {
    strengths.push(`Form score of ${data.formScore}% — your ${name.toLowerCase()} technique is dialed in.`);
  } else if (data.formScore >= 65) {
    strengths.push(`Solid ${data.formScore}% form score with room to sharpen technique.`);
  }
  if (data.reps >= 12) {
    strengths.push(`${data.reps} clean reps completed — great work capacity.`);
  } else if (data.reps > 0) {
    strengths.push(`${data.reps} reps logged with full camera tracking.`);
  }
  if (data.balanceIndex > 0 && data.balanceIndex < 10) {
    strengths.push(`Left/right balance within ${data.balanceIndex}% — very symmetrical movement.`);
  }
  if (data.fatigueEvents === 0 && data.duration > 120) {
    strengths.push("No fatigue breakdown detected — your conditioning held up the whole set.");
  }

  const uniqueErrors = [...new Set(data.errorMessages ?? [])];
  for (const err of uniqueErrors.slice(0, 3)) {
    corrections.push(err);
  }
  if (data.balanceIndex >= 15) {
    corrections.push(`One side is working ${data.balanceIndex}% harder — add a unilateral accessory to even it out.`);
  }
  if (data.fatigueEvents >= 2) {
    corrections.push("Form broke down under fatigue — cap sets 2 reps before failure while technique is still new.");
  }
  if (corrections.length === 0 && data.formScore < 85) {
    corrections.push("Slow the tempo — 2 seconds down, 1 second up — for more control and muscle tension.");
  }

  const headline =
    data.formScore >= 85
      ? `Excellent session — ${data.formScore}% form score on ${name}. That's how you build strength safely.`
      : data.formScore >= 65
      ? `Good work on ${name} — ${data.formScore}% form score. Fix the notes below and you'll break 85%.`
      : `Session logged. Your ${name.toLowerCase()} form needs attention — quality beats quantity every time.`;

  const focus =
    uniqueErrors.length > 0
      ? `Next session: focus on one cue only — ${uniqueErrors[0]?.toLowerCase()}. Nail that before adding weight or reps.`
      : data.formScore >= 85
      ? `You've earned progression: add a little weight or 2 extra reps next ${name.toLowerCase()} session.`
      : `Repeat this workout at the same difficulty and aim to beat ${data.formScore}% form score.`;

  return { headline, strengths: strengths.slice(0, 3), corrections: corrections.slice(0, 3), focus };
}

// ---- Progress analysis (was: progress-analysis edge function) ----

export interface ProgressAnalysis {
  narrative: string;
  trend: "improving" | "stable" | "declining";
  keyMetric: string;
  risk: string | null;
  projection: string;
}

export function generateProgressAnalysis(workouts: WorkoutRow[]): ProgressAnalysis | null {
  if (workouts.length < 2) return null;

  const recent = workouts.slice(0, 6);
  const scores = recent.map((w) => w.form_score ?? 0);
  const newest = scores[0];
  const oldest = scores[scores.length - 1];
  const delta = newest - oldest;
  const trend: ProgressAnalysis["trend"] = delta > 3 ? "improving" : delta < -3 ? "declining" : "stable";

  const totalReps = workouts.reduce((s, w) => s + w.reps, 0);
  const totalCalories = workouts.reduce((s, w) => s + (w.calories ?? 0), 0);
  const totalFatigue = recent.reduce((s, w) => s + (w.fatigue_events ?? 0), 0);

  const narrative =
    trend === "improving"
      ? `Your form score climbed from ${oldest}% to ${newest}% over your last ${recent.length} workouts. You've logged ${totalReps} total reps and burned roughly ${totalCalories} kcal — technique and consistency are both trending the right way.`
      : trend === "declining"
      ? `Form score slipped from ${oldest}% to ${newest}% across your last ${recent.length} workouts. That usually means accumulated fatigue or progressing load too fast — one lighter technique-focused week will bring it back.`
      : `You're holding steady around ${newest}% form score across ${recent.length} recent workouts, with ${totalReps} lifetime reps tracked. Consistency is the base — now nudge intensity up to force adaptation.`;

  const keyMetric =
    trend === "improving"
      ? `Form score +${delta} points over the last ${recent.length} workouts`
      : trend === "declining"
      ? `Form score ${delta} points over the last ${recent.length} workouts`
      : `Form score steady at ~${newest}%`;

  const risk =
    totalFatigue >= 5
      ? `${totalFatigue} fatigue events across recent workouts — schedule a deload or extra rest day this week.`
      : null;

  const projection =
    trend === "improving"
      ? "At this rate you'll be consistently above 90% form score within 2–3 weeks — prime time to add load."
      : trend === "declining"
      ? "Projected to recover within a week if you prioritize sleep and drop volume ~30% for 3–4 sessions."
      : "Expect a strength bump within 2 weeks if you add one extra set per exercise at current quality.";

  return { narrative, trend, keyMetric, risk, projection };
}

// ---- Exercise recommendation (was: exercise-recommendation edge function) ----

export interface ExerciseRecommendation {
  recommendedId: string | null;
  reason: string;
  priority: "high" | "medium" | "low";
  avoidId: string | null;
  avoidReason: string | null;
}

export function generateRecommendation(
  workouts: WorkoutRow[],
  profile: Profile
): ExerciseRecommendation {
  if (workouts.length === 0) {
    const starter = profile.fitness_level === "Advanced" ? "lunge" : "squat";
    return {
      recommendedId: starter,
      reason: `Perfect first exercise to calibrate MoveMetric's camera tracking — it reads your depth, tempo, and knee tracking from rep one${profile.primary_goal ? `, and it's foundational for your ${profile.primary_goal.toLowerCase()} goal` : ""}.`,
      priority: "high",
      avoidId: null,
      avoidReason: null,
    };
  }

  // Find least-recently-trained muscle groups
  const recentGroups = new Set(workouts.slice(0, 3).flatMap((w) => w.muscle_groups ?? []));
  const fresh = exercises.find((e) => !e.muscleGroups.some((g) => recentGroups.has(g)));
  const lastWorkout = workouts[0];
  const highFatigue = (lastWorkout.fatigue_events ?? 0) >= 3;

  if (fresh) {
    return {
      recommendedId: fresh.id,
      reason: `Your last few workouts hit ${[...recentGroups].slice(0, 3).join(", ").toLowerCase()} — ${fresh.name} targets fresh muscles (${fresh.muscleGroups.join(", ").toLowerCase()}) so you keep training while the others recover.`,
      priority: highFatigue ? "high" : "medium",
      avoidId: highFatigue ? lastWorkout.exercise_id : null,
      avoidReason: highFatigue
        ? `Camera detected ${lastWorkout.fatigue_events} fatigue events last session — give those muscles 48h.`
        : null,
    };
  }

  const weakest = [...workouts].sort((a, b) => (a.form_score ?? 0) - (b.form_score ?? 0))[0];
  return {
    recommendedId: weakest.exercise_id,
    reason: `Your ${weakest.exercise_name} form score (${weakest.form_score}%) is your biggest opportunity — repeating it while fresh is the fastest way to improve.`,
    priority: "medium",
    avoidId: null,
    avoidReason: null,
  };
}

// ---- Today's workout generator ----

export interface TodaysWorkoutItem {
  exerciseId: string;
  name: string;
  sets: number;
  reps: number | string;
}

export function generateTodaysWorkout(
  checkIn: CheckIn,
  profile: Profile,
  workouts: WorkoutRow[]
): { items: TodaysWorkoutItem[]; note: string } {
  const lowEnergy = checkIn.energy <= 2 || checkIn.sleep_hours < 6 || checkIn.soreness >= 4;
  const recentGroups = new Set(workouts.slice(0, 2).flatMap((w) => w.muscle_groups ?? []));

  let pool = exercises.filter((e) => !e.muscleGroups.some((g) => recentGroups.has(g)));
  if (pool.length < 3) pool = exercises;
  if (!profile.gym_access && profile.home_equipment.length === 0) {
    const bodyweight = pool.filter((e) => e.equipment === "None" || e.equipment === "Optional Weights");
    if (bodyweight.length >= 2) pool = bodyweight;
  }

  const count = checkIn.duration_min <= 20 ? 2 : checkIn.duration_min <= 40 ? 3 : 4;
  const level = profile.fitness_level;
  const baseSets = lowEnergy ? 2 : level === "Advanced" ? 4 : 3;
  const baseReps = lowEnergy ? 8 : level === "Beginner" ? 10 : 12;

  const items: TodaysWorkoutItem[] = pool.slice(0, count).map((e) => ({
    exerciseId: e.id,
    name: e.name,
    sets: baseSets,
    reps: e.repBased ? baseReps : `${lowEnergy ? 30 : 45}s hold`,
  }));

  const note = lowEnergy
    ? "Recovery mode today: low energy or high soreness detected, so volume is trimmed ~30%. Move well, don't chase numbers."
    : `Fresh and ready — ${count} exercises targeting muscles you haven't hit recently. Beat your last form scores.`;

  return { items, note };
}

// ---- Nutrition (new for MoveMetric) ----

export interface NutritionPlan {
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  meals: { name: string; description: string; protein: number; kcal: number }[];
  supplements: Supplement[];
  hydrationL: number;
}

export interface Supplement {
  name: string;
  why: string;
  budget: boolean;
  category: "Performance" | "Recovery" | "Health";
}

interface SupplementCatalogEntry extends Supplement {
  goals?: FitnessGoal[];
  minLevel?: NonNullable<Profile["fitness_level"]>;
  forGender?: "male" | "female";
  lowEnergyOnly?: boolean;
  universal?: boolean;
}

// A broader, tagged catalog — filtered and ranked per-profile in selectSupplements().
const SUPPLEMENT_CATALOG: SupplementCatalogEntry[] = [
  { name: "Whey protein", why: "Cheapest cost-per-gram way to hit your protein target", budget: true, category: "Performance", universal: true },
  { name: "Creatine monohydrate (5g/day)", why: "Most-studied supplement in existence — strength and recovery", budget: true, category: "Performance", universal: true },
  { name: "Vitamin D3", why: "Most people are deficient; supports recovery and hormones", budget: true, category: "Health", universal: true },
  { name: "Multivitamin", why: "Cheap insurance against gaps from a training-focused diet", budget: true, category: "Health", universal: true },
  { name: "Fish oil (Omega-3)", why: "Joint health and inflammation management", budget: false, category: "Health" },
  { name: "Magnesium glycinate", why: "Better sleep quality — where the muscle is actually built", budget: false, category: "Recovery" },
  { name: "Electrolytes", why: "For longer or sweatier sessions", budget: false, category: "Performance" },
  { name: "Casein protein", why: "Slow-digesting protein before bed supports overnight muscle repair", budget: false, category: "Recovery", goals: ["Build Muscle", "Bodybuilding", "Powerlifting"] },
  { name: "Beta-alanine (3-5g/day)", why: "Delays muscular fatigue on sets lasting 60-240 seconds", budget: false, category: "Performance", goals: ["Powerlifting", "Athletic Performance", "Bodybuilding"], minLevel: "Intermediate" },
  { name: "Citrulline malate", why: "Boosts blood flow and reps-to-fatigue on high-volume training days", budget: false, category: "Performance", goals: ["Bodybuilding", "Build Muscle"], minLevel: "Intermediate" },
  { name: "EAA / BCAA blend", why: "Useful if you train fasted — spares muscle during long sessions", budget: false, category: "Performance", goals: ["Lose Weight", "Athletic Performance"] },
  { name: "L-carnitine", why: "May support fat oxidation during steady-state cardio", budget: false, category: "Performance", goals: ["Lose Weight"] },
  { name: "Green tea extract", why: "Mild metabolic boost to pair with a calorie deficit", budget: false, category: "Health", goals: ["Lose Weight"] },
  { name: "Collagen + Vitamin C", why: "Supports connective tissue under heavy, repeated loading", budget: false, category: "Recovery", goals: ["Powerlifting", "Bodybuilding"], minLevel: "Advanced" },
  { name: "Ashwagandha", why: "May blunt cortisol and improve training stress tolerance", budget: false, category: "Recovery", goals: ["Athletic Performance", "Powerlifting"] },
  { name: "Melatonin (low dose)", why: "Helps re-establish a sleep rhythm during low-energy stretches", budget: false, category: "Recovery", lowEnergyOnly: true },
  { name: "Iron (with a blood test first)", why: "Iron needs run higher for menstruating athletes — deficiency tanks endurance", budget: false, category: "Health", forGender: "female" },
  { name: "Calcium + Vitamin K2", why: "Supports bone density alongside heavy resistance training", budget: false, category: "Health", forGender: "female" },
  { name: "Zinc", why: "Commonly under-consumed; supports immune function and recovery from hard training blocks", budget: true, category: "Health" },
  { name: "Pre-workout (caffeine + citrulline)", why: "A reliable energy boost on sessions where check-in energy is low", budget: false, category: "Performance", lowEnergyOnly: true },
];

export function selectSupplements(profile: Profile, lowEnergy = false): Supplement[] {
  const level = profile.fitness_level;
  const levelRank: Record<string, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 };
  const genderTag = (profile.gender ?? "").toLowerCase().startsWith("f") ? "female" : "male";

  const scored = SUPPLEMENT_CATALOG.filter((s) => {
    if (s.minLevel && (level == null || levelRank[level] < levelRank[s.minLevel])) return false;
    if (s.forGender && s.forGender !== genderTag) return false;
    if (s.lowEnergyOnly && !lowEnergy) return false;
    return true;
  }).map((s) => {
    let score = 0;
    if (s.universal) score += 3;
    if (s.goals && profile.primary_goal && s.goals.includes(profile.primary_goal)) score += 2;
    if (s.budget) score += 1;
    return { entry: s, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 9).map(({ entry }) => ({
    name: entry.name,
    why: entry.why,
    budget: entry.budget,
    category: entry.category,
  }));
}

export function generateNutritionPlan(profile: Profile): NutritionPlan {
  const kg = profile.weight_kg ?? 75;
  const heightCm = profile.height_cm ?? 175;
  const age = profile.age ?? 25;
  const male = (profile.gender ?? "male").toLowerCase().startsWith("m");

  // Mifflin-St Jeor BMR × moderate activity
  const bmr = 10 * kg + 6.25 * heightCm - 5 * age + (male ? 5 : -161);
  const tdee = bmr * 1.5;

  const goal = profile.primary_goal;
  const calorieTarget = Math.round(
    goal === "Lose Weight" ? tdee - 450 :
    goal === "Build Muscle" || goal === "Bodybuilding" ? tdee + 300 :
    goal === "Powerlifting" ? tdee + 200 :
    tdee
  );

  const proteinG = Math.round(kg * (goal === "Lose Weight" ? 2.2 : 1.8));
  const fatG = Math.round((calorieTarget * 0.27) / 9);
  const carbsG = Math.round((calorieTarget - proteinG * 4 - fatG * 9) / 4);

  const cutting = goal === "Lose Weight";
  const meals = [
    {
      name: "Breakfast",
      description: cutting
        ? "Greek yogurt bowl with berries and a scoop of protein"
        : "4-egg scramble, oats with banana and peanut butter",
      protein: cutting ? 35 : 40,
      kcal: cutting ? 350 : 650,
    },
    {
      name: "Lunch",
      description: "Chicken thigh + rice + roasted vegetables (budget classic — meal-preps for ~$3/serving)",
      protein: 45,
      kcal: cutting ? 500 : 700,
    },
    {
      name: "Post-workout",
      description: "Protein shake + fruit — fast fuel within an hour of training",
      protein: 30,
      kcal: 250,
    },
    {
      name: "Dinner",
      description: cutting
        ? "Lean ground beef or tofu stir-fry, extra veggies, small portion of rice"
        : "Salmon or ground beef pasta with olive oil and greens",
      protein: 45,
      kcal: cutting ? 500 : 750,
    },
  ];

  const supplements = selectSupplements(profile);

  return { calorieTarget, proteinG, carbsG, fatG, meals, supplements, hydrationL: Math.round((kg * 0.045) * 10) / 10 };
}

// ---- Recovery recommendations ----

export function generateRecovery(data: {
  fatigueEvents: number;
  formScore: number;
  duration: number;
}): string[] {
  const recs: string[] = [];
  if (data.fatigueEvents >= 2) {
    recs.push("High fatigue detected — take 48h before training these muscles again.");
    recs.push("10 minutes of light walking or cycling today will speed recovery more than full rest.");
  } else {
    recs.push("Light fatigue — these muscles will be ready again in ~24–36h.");
  }
  recs.push("Aim for 7–9 hours of sleep tonight; it's when the actual muscle building happens.");
  recs.push(`Drink ~500ml of water in the next hour — you just burned through your reserves.`);
  if (data.formScore < 70) {
    recs.push("Spend 5 minutes on mobility for the joints involved — restricted range is hurting your form score.");
  }
  return recs;
}

// ---- Daily tip (was: daily-tip edge function) ----

const TIPS = [
  "Progressive overload doesn't just mean more weight — an extra rep, a slower tempo, or a deeper range all count.",
  "Your muscles don't know numbers, they know tension. A controlled 10 beats a sloppy 15 every time.",
  "Protein target trick: aim for your bodyweight in kg × 1.8g. Spread it over 4 meals and it's easy.",
  "The best training program is the one you'll actually repeat. Consistency beats optimization.",
  "Soreness isn't the goal — progress is. You can grow without being wrecked for 3 days.",
  "Warm up the movement, not just the muscles: 2 light sets of your first exercise beats 10 minutes of random stretching.",
  "Film-quality form now = heavier weights later. Technique is a multiplier on everything you lift.",
  "Sleep is the most anabolic thing you do all day. Guard your 8 hours like a PR.",
  "Hitting a plateau? Change one variable, not five. Otherwise you won't know what worked.",
  "Rest 2–3 minutes on compound lifts. Rushing rest costs you reps on the next set.",
];

export function getDailyTip(): string {
  const day = Math.floor(Date.now() / 86400000);
  return TIPS[day % TIPS.length];
}

// ---- Muscle group helper ----

export function getMuscleGroupsFor(exerciseId: string): string[] {
  return getExercise(exerciseId)?.muscleGroups ?? [];
}
