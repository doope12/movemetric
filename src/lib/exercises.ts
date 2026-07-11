// MoveMetric exercise catalog.
// Every exercise here has a matching computer-vision config in Session.tsx
// (angle tracking, rep counting, and form checks keyed by `id`).

export type MuscleGroup =
  | "Quads" | "Glutes" | "Hamstrings" | "Calves"
  | "Chest" | "Back" | "Shoulders" | "Biceps" | "Triceps"
  | "Core" | "Full Body";

export interface Exercise {
  id: string;
  name: string;
  category: "Legs" | "Push" | "Pull" | "Arms" | "Shoulders" | "Core" | "Full Body";
  muscleGroups: MuscleGroup[];
  equipment: "None" | "Dumbbells" | "Barbell" | "Bench" | "Optional Weights";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  /** MET value used for calorie estimation */
  met: number;
  description: string;
  formGoal: string;
  cameraTracks: string;
  /** true when the camera pipeline counts reps; false for timed holds */
  repBased: boolean;
}

export const exercises: Exercise[] = [
  {
    id: "squat",
    name: "Squat",
    category: "Legs",
    muscleGroups: ["Quads", "Glutes", "Hamstrings"],
    equipment: "Optional Weights",
    difficulty: "Beginner",
    duration: "8 min",
    met: 5.5,
    description:
      "The king of lower-body lifts. The camera tracks your knee and hip angles in real time, scores your depth, and calls out knees caving inward before it becomes a habit.",
    formGoal: "Hit parallel or below with knees tracking over your toes",
    cameraTracks: "Depth, knee tracking, tempo, lockout",
    repBased: true,
  },
  {
    id: "pushup",
    name: "Push-Up",
    category: "Push",
    muscleGroups: ["Chest", "Triceps", "Shoulders", "Core"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "6 min",
    met: 6.5,
    description:
      "Full range-of-motion push-ups with live elbow-angle tracking. MoveMetric checks your bottom depth, full lockout at the top, and whether your hips are sagging.",
    formGoal: "Chest to 90° elbow bend, full lockout, rigid plank line",
    cameraTracks: "Elbow angle, hip sag, lockout, tempo",
    repBased: true,
  },
  {
    id: "bicep-curl",
    name: "Bicep Curl",
    category: "Arms",
    muscleGroups: ["Biceps"],
    equipment: "Dumbbells",
    difficulty: "Beginner",
    duration: "5 min",
    met: 3.8,
    description:
      "Strict curls with both arms tracked simultaneously. Catches shoulder shrugging, elbow drift, and half reps so every rep actually builds your biceps.",
    formGoal: "Full stretch to full squeeze without swinging",
    cameraTracks: "Elbow angle both arms, shoulder cheat, range of motion",
    repBased: true,
  },
  {
    id: "shoulder-press",
    name: "Shoulder Press",
    category: "Shoulders",
    muscleGroups: ["Shoulders", "Triceps"],
    equipment: "Dumbbells",
    difficulty: "Intermediate",
    duration: "6 min",
    met: 5.0,
    description:
      "Overhead pressing with lockout detection. The camera measures your overhead range and flags excessive back lean — the most common press mistake.",
    formGoal: "Full overhead lockout without leaning back",
    cameraTracks: "Overhead range, lockout, torso lean",
    repBased: true,
  },
  {
    id: "lateral-raise",
    name: "Lateral Raise",
    category: "Shoulders",
    muscleGroups: ["Shoulders"],
    equipment: "Dumbbells",
    difficulty: "Beginner",
    duration: "5 min",
    met: 4.0,
    description:
      "Side delt isolation with both arms tracked for symmetry. MoveMetric checks you hit shoulder height without swinging or shrugging the weight up.",
    formGoal: "Raise to shoulder height, both arms moving together",
    cameraTracks: "Arm angle both sides, torso sway, height symmetry",
    repBased: true,
  },
  {
    id: "lunge",
    name: "Lunge",
    category: "Legs",
    muscleGroups: ["Quads", "Glutes", "Hamstrings"],
    equipment: "Optional Weights",
    difficulty: "Intermediate",
    duration: "8 min",
    met: 5.5,
    description:
      "Single-leg strength with balance scoring. Tracks front-knee depth, knee tracking over the toes, and torso position through every rep.",
    formGoal: "Front knee to 90°, torso tall, knee over toes",
    cameraTracks: "Knee depth, knee tracking, balance, torso lean",
    repBased: true,
  },
  {
    id: "rdl",
    name: "Romanian Deadlift",
    category: "Legs",
    muscleGroups: ["Hamstrings", "Glutes", "Back"],
    equipment: "Dumbbells",
    difficulty: "Intermediate",
    duration: "7 min",
    met: 5.0,
    description:
      "The hip hinge, mastered. The camera measures your hip-hinge angle and depth so you load the hamstrings — not the lower back.",
    formGoal: "Deep hinge with soft knees and a long, flat back",
    cameraTracks: "Hip hinge angle, depth, back position",
    repBased: true,
  },
  {
    id: "glute-bridge",
    name: "Glute Bridge / Hip Thrust",
    category: "Legs",
    muscleGroups: ["Glutes", "Hamstrings", "Core"],
    equipment: "Optional Weights",
    difficulty: "Beginner",
    duration: "6 min",
    met: 4.0,
    description:
      "Glute-focused hip extension with full-lockout detection. MoveMetric confirms you reach a straight line from shoulders to knees on every rep.",
    formGoal: "Full hip lockout — straight line shoulder to knee",
    cameraTracks: "Hip extension angle, lockout, tempo",
    repBased: true,
  },
  {
    id: "calf-raise",
    name: "Calf Raise",
    category: "Legs",
    muscleGroups: ["Calves"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "5 min",
    met: 3.5,
    description:
      "Full-range calf work with left/right symmetry tracking. Catches uneven push-off so both calves grow evenly.",
    formGoal: "Max height every rep, even on both sides",
    cameraTracks: "Heel height, ankle angle, left/right balance",
    repBased: true,
  },
  {
    id: "plank",
    name: "Plank",
    category: "Core",
    muscleGroups: ["Core", "Shoulders"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "4 min",
    met: 3.5,
    description:
      "A timed hold with live body-line scoring. The camera measures the straight line from shoulders to ankles and alerts the moment your hips sag or pike.",
    formGoal: "Hold a perfectly straight body line as long as possible",
    cameraTracks: "Body line angle, hip sag, hold time",
    repBased: false,
  },
  {
    id: "jumping-jack",
    name: "Jumping Jack",
    category: "Full Body",
    muscleGroups: ["Full Body", "Shoulders", "Calves"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "5 min",
    met: 8.0,
    description:
      "Classic cardio with full-body tracking. MoveMetric times your arm swing to full overhead lockout and checks that your feet spread wide enough on every jump.",
    formGoal: "Arms fully overhead, feet spread wide, in sync",
    cameraTracks: "Arm overhead angle, foot spread, tempo",
    repBased: true,
  },
  {
    id: "mountain-climber",
    name: "Mountain Climber",
    category: "Core",
    muscleGroups: ["Core", "Shoulders", "Full Body"],
    equipment: "None",
    difficulty: "Intermediate",
    duration: "6 min",
    met: 8.0,
    description:
      "Fast-paced knee drives from a plank position. The camera tracks each knee drive toward your chest and flags the moment your hips ride up out of the plank line.",
    formGoal: "Drive knees to chest while keeping a flat plank line",
    cameraTracks: "Knee drive angle, hip height, tempo",
    repBased: true,
  },
  {
    id: "high-knees",
    name: "High Knees",
    category: "Legs",
    muscleGroups: ["Quads", "Core", "Full Body"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "5 min",
    met: 8.0,
    description:
      "Standing knee drives with real-time height tracking. MoveMetric confirms each knee reaches hip height and calls out if you start leaning back.",
    formGoal: "Knees to hip height, torso tall and upright",
    cameraTracks: "Knee drive angle, torso lean, tempo",
    repBased: true,
  },
  {
    id: "sit-up",
    name: "Sit-Up",
    category: "Core",
    muscleGroups: ["Core"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "5 min",
    met: 4.0,
    description:
      "Full range-of-motion sit-ups with torso-angle tracking. The camera measures how far you curl up on every rep so half reps don't count.",
    formGoal: "Curl all the way up, then lower with control",
    cameraTracks: "Torso curl angle, rep depth, tempo",
    repBased: true,
  },
  {
    id: "wall-sit",
    name: "Wall Sit",
    category: "Legs",
    muscleGroups: ["Quads", "Glutes"],
    equipment: "None",
    difficulty: "Beginner",
    duration: "5 min",
    met: 3.0,
    description:
      "A timed isometric hold against a wall. MoveMetric tracks your knee angle and only counts hold time while your thighs stay parallel to the ground.",
    formGoal: "Thighs parallel to the ground for as long as possible",
    cameraTracks: "Knee angle, hold time",
    repBased: false,
  },
  {
    id: "side-plank",
    name: "Side Plank",
    category: "Core",
    muscleGroups: ["Core", "Shoulders"],
    equipment: "None",
    difficulty: "Intermediate",
    duration: "4 min",
    met: 3.0,
    description:
      "A timed side hold with live body-line scoring, just like the plank but on your side. The camera flags the instant your hips drop out of line.",
    formGoal: "Hold a straight line from shoulder to ankle on your side",
    cameraTracks: "Body line angle, hip sag, hold time",
    repBased: false,
  },
];

export const getExercise = (id: string | undefined) =>
  exercises.find((e) => e.id === id);

export const difficultyColor: Record<string, string> = {
  Beginner: "bg-success/10 text-success",
  Intermediate: "bg-warning/10 text-warning",
  Advanced: "bg-destructive/10 text-destructive",
};
