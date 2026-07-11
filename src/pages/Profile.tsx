import { motion } from "framer-motion";
import { Lightbulb, Dumbbell, Target, Ruler, Users, ChevronRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/contexts/ProfileContext";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkouts, logWeight, FitnessGoal, Profile as ProfileType } from "@/lib/db";
import { getDailyTip } from "@/lib/aiCoach";

const GOALS: FitnessGoal[] = [
  "Lose Weight",
  "Build Muscle",
  "Powerlifting",
  "Bodybuilding",
  "Athletic Performance",
  "General Fitness",
];

const LEVELS: NonNullable<ProfileType["fitness_level"]>[] = ["Beginner", "Intermediate", "Advanced"];
const EXPERIENCE = ["< 1 year", "1–3 years", "3+ years"];
const GENDERS = ["Male", "Female", "Other"];
const EQUIPMENT = ["Dumbbells", "Barbell", "Bands", "Kettlebell", "Pull-up Bar", "Bench"];

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "A";
}

function Chip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
        active
          ? "bg-primary text-primary-foreground border-primary shadow-sm"
          : "bg-muted/30 text-muted-foreground border-border/50 hover:bg-muted/50"
      }`}
    >
      {label}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{label}</p>
      {children}
    </div>
  );
}

const inputClass =
  "w-full h-10 rounded-xl bg-muted/30 border border-border/50 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40";

export default function Profile() {
  const { profile, updateProfile } = useProfile();
  const { signOut } = useAuth();
  const [tip] = useState(() => getDailyTip());
  const { data: workouts = [] } = useQuery({ queryKey: ["workouts"], queryFn: getWorkouts });

  const stats = useMemo(() => {
    const memberSince =
      workouts.length > 0
        ? new Date(workouts[workouts.length - 1].created_at).toLocaleDateString(undefined, {
            month: "short",
            year: "numeric",
          })
        : "Today";

    // Simple streak: consecutive calendar days with a workout, ending today or yesterday
    const days = [...new Set(workouts.map((w) => new Date(w.created_at).toDateString()))]
      .map((d) => new Date(d).getTime())
      .sort((a, b) => b - a);
    let streak = 0;
    if (days.length > 0) {
      const dayMs = 86400000;
      const today = new Date(new Date().toDateString()).getTime();
      if (today - days[0] <= dayMs) {
        streak = 1;
        for (let i = 1; i < days.length; i++) {
          if (days[i - 1] - days[i] === dayMs) streak++;
          else break;
        }
      }
    }

    return { total: workouts.length, memberSince, streak };
  }, [workouts]);

  const toggleEquipment = (item: string) => {
    const has = profile.home_equipment.includes(item);
    updateProfile({
      home_equipment: has
        ? profile.home_equipment.filter((e) => e !== item)
        : [...profile.home_equipment, item],
    });
  };

  const commitWeight = () => {
    if (profile.weight_kg != null && profile.weight_kg > 20 && profile.weight_kg < 400) {
      logWeight(profile.weight_kg);
    }
  };

  return (
    <Layout>
      <div className="container px-4 py-8 pb-24 md:pb-8 max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">Athlete Profile</p>
          <h1 className="font-display text-3xl font-bold text-foreground">Your Profile</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Your coach, workouts, and nutrition all adapt to what you set here.
          </p>
        </motion.div>

        {/* Avatar + stats strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass rounded-2xl p-5 mb-6"
        >
          <div className="flex items-center gap-4 mb-5">
            <div className="h-16 w-16 rounded-full gradient-primary flex items-center justify-center flex-shrink-0">
              <span className="font-display text-xl font-bold text-primary-foreground">
                {initials(profile.full_name)}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-lg font-bold text-foreground truncate">{profile.full_name}</p>
              <p className="text-xs text-muted-foreground">
                {profile.primary_goal ?? "Set your goal below"}
                {profile.fitness_level ? ` · ${profile.fitness_level}` : ""}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/20 p-3 text-center">
              <p className="font-display text-xl font-bold text-primary">{stats.total}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Workouts</p>
            </div>
            <div className="rounded-xl bg-muted/20 p-3 text-center">
              <p className="font-display text-xl font-bold text-accent">
                {stats.streak}
                <span className="text-sm"> {stats.streak === 1 ? "day" : "days"}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Streak</p>
            </div>
            <div className="rounded-xl bg-muted/20 p-3 text-center">
              <p className="font-display text-sm font-bold text-foreground leading-7">{stats.memberSince}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Member since</p>
            </div>
          </div>
        </motion.div>

        {/* Daily tip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-5 mb-6 border border-accent/20 bg-accent/5"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="bg-accent/10 rounded-lg p-1.5">
              <Lightbulb className="h-4 w-4 text-accent" />
            </div>
            <p className="text-xs font-bold text-foreground uppercase tracking-wider">Coach's Tip of the Day</p>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">{tip}</p>
        </motion.div>

        {/* Basics */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="glass rounded-2xl p-5 mb-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">The Basics</p>
          </div>

          <Field label="Name">
            <input
              className={inputClass}
              value={profile.full_name}
              onChange={(e) => updateProfile({ full_name: e.target.value })}
              placeholder="Your name"
            />
          </Field>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Age">
              <input
                type="number"
                className={inputClass}
                value={profile.age ?? ""}
                onChange={(e) =>
                  updateProfile({ age: e.target.value ? parseInt(e.target.value) : null })
                }
                placeholder="25"
              />
            </Field>
            <Field label="Height (cm)">
              <input
                type="number"
                className={inputClass}
                value={profile.height_cm ?? ""}
                onChange={(e) =>
                  updateProfile({ height_cm: e.target.value ? parseFloat(e.target.value) : null })
                }
                placeholder="175"
              />
            </Field>
            <Field label="Weight (kg)">
              <input
                type="number"
                className={inputClass}
                value={profile.weight_kg ?? ""}
                onChange={(e) =>
                  updateProfile({ weight_kg: e.target.value ? parseFloat(e.target.value) : null })
                }
                onBlur={commitWeight}
                placeholder="75"
              />
            </Field>
          </div>

          <Field label="Gender">
            <div className="flex flex-wrap gap-2">
              {GENDERS.map((g) => (
                <Chip
                  key={g}
                  label={g}
                  active={profile.gender === g}
                  onClick={() => updateProfile({ gender: g })}
                />
              ))}
            </div>
          </Field>
        </motion.div>

        {/* Training background */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl p-5 mb-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Training Background</p>
          </div>

          <Field label="Fitness Level">
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <Chip
                  key={l}
                  label={l}
                  active={profile.fitness_level === l}
                  onClick={() => updateProfile({ fitness_level: l })}
                />
              ))}
            </div>
          </Field>

          <Field label="Lifting Experience">
            <div className="flex flex-wrap gap-2">
              {EXPERIENCE.map((e) => (
                <Chip
                  key={e}
                  label={e}
                  active={profile.experience === e}
                  onClick={() => updateProfile({ experience: e })}
                />
              ))}
            </div>
          </Field>

          <Field label="Gym Access">
            <div className="flex flex-wrap gap-2">
              <Chip
                label="I train at a gym"
                active={profile.gym_access}
                onClick={() => updateProfile({ gym_access: true })}
              />
              <Chip
                label="Home workouts"
                active={!profile.gym_access}
                onClick={() => updateProfile({ gym_access: false })}
              />
            </div>
          </Field>

          <Field label="Home Equipment">
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  active={profile.home_equipment.includes(item)}
                  onClick={() => toggleEquipment(item)}
                />
              ))}
            </div>
          </Field>
        </motion.div>

        {/* Goal */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass rounded-2xl p-5 mb-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Primary Goal</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <Chip
                key={g}
                label={g}
                active={profile.primary_goal === g}
                onClick={() => updateProfile({ primary_goal: g })}
              />
            ))}
          </div>
        </motion.div>

        {/* Coach link */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-6"
        >
          <Link
            to="/my-coach"
            className="glass rounded-2xl p-5 flex items-center gap-3 hover:bg-primary/5 transition-colors"
          >
            <div className="bg-accent/10 rounded-lg p-2 flex-shrink-0">
              <Users className="h-4 w-4 text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">Your Coach</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Browse coaches, send a request, and see their notes and plans.
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground/50 flex-shrink-0" />
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="space-y-3"
        >
          <Button variant="hero" className="w-full" asChild>
            <Link to="/exercises">Start a Workout</Link>
          </Button>
          <Button variant="outline" className="w-full" onClick={() => signOut()}>
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </motion.div>
      </div>
    </Layout>
  );
}
