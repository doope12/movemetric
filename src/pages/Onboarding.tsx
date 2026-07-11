import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Medal,
  Sparkles,
  Trophy,
  UserRound,
  Zap,
  HeartPulse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { setOnboarded, logWeight, FitnessGoal, Profile } from "@/lib/db";
import { useProfile } from "@/contexts/ProfileContext";
import ThemeToggle from "@/components/ThemeToggle";

const EQUIPMENT = ["Dumbbells", "Barbell", "Bands", "Pull-up bar", "Bench", "Kettlebell"];

const LEVELS: {
  id: NonNullable<Profile["fitness_level"]>;
  icon: typeof Zap;
  blurb: string;
}[] = [
  { id: "Beginner", icon: Zap, blurb: "New to training or coming back after a break" },
  { id: "Intermediate", icon: Flame, blurb: "Consistent training, solid on the basics" },
  { id: "Advanced", icon: Trophy, blurb: "Years under the bar, chasing the last few percent" },
];

const GOALS: { id: FitnessGoal; icon: typeof Flame; blurb: string }[] = [
  { id: "Lose Weight", icon: Flame, blurb: "Burn fat, keep muscle" },
  { id: "Build Muscle", icon: Dumbbell, blurb: "Add size and strength" },
  { id: "Powerlifting", icon: Medal, blurb: "Squat, bench, deadlift numbers" },
  { id: "Bodybuilding", icon: Trophy, blurb: "Sculpt and shape physique" },
  { id: "Athletic Performance", icon: Zap, blurb: "Faster, springier, sport-ready" },
  { id: "General Fitness", icon: HeartPulse, blurb: "Feel great, move well" },
];

const STEP_TITLES = ["About you", "Your training", "Your goal"];

export default function Onboarding() {
  const navigate = useNavigate();
  const { updateProfile } = useProfile();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  // Step 1
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");

  // Step 2
  const [level, setLevel] = useState<Profile["fitness_level"]>(null);
  const [experience, setExperience] = useState("");
  const [gymAccess, setGymAccess] = useState(false);
  const [equipment, setEquipment] = useState<string[]>([]);

  // Step 3
  const [goal, setGoal] = useState<FitnessGoal | null>(null);
  const [finishing, setFinishing] = useState(false);

  const toggleEquipment = (item: string) =>
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item]
    );

  const go = (dir: number) => {
    setDirection(dir);
    setStep((s) => Math.max(0, Math.min(2, s + dir)));
  };

  const finish = async () => {
    setFinishing(true);
    const weight = weightKg ? parseFloat(weightKg) : null;
    await updateProfile({
      ...(name.trim() ? { full_name: name.trim() } : {}),
      age: age ? parseInt(age, 10) : null,
      gender: gender || null,
      height_cm: heightCm ? parseFloat(heightCm) : null,
      weight_kg: weight,
      fitness_level: level,
      experience: experience || null,
      gym_access: gymAccess,
      home_equipment: equipment,
      primary_goal: goal,
    });
    if (weight && weight > 0) await logWeight(weight);
    await setOnboarded();
    navigate("/home");
  };

  const skip = async () => {
    await setOnboarded();
    navigate("/home");
  };

  const variants = {
    enter: (dir: number) => ({ opacity: 0, x: dir * 40 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: dir * -40 }),
  };

  return (
    <div className="min-h-screen gradient-hero flex flex-col items-center px-4 py-8 md:py-14">
      {/* Brand + progress */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg mb-8"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="MoveMetric" className="h-9 w-auto" />
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle className="text-white/70 hover:text-white hover:bg-white/10" />
            <button
              onClick={skip}
              className="text-xs font-semibold text-white/70 hover:text-white transition-colors"
            >
              Skip for now
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {STEP_TITLES.map((t, i) => (
            <div key={t} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  i <= step ? "gradient-primary" : "bg-muted/40"
                }`}
              />
              <p
                className={`text-[10px] font-bold uppercase tracking-wider mt-1.5 ${
                  i === step ? "text-primary" : "text-muted-foreground/60"
                }`}
              >
                {t}
              </p>
            </div>
          ))}
        </div>
      </motion.div>

      <div className="w-full max-w-lg flex-1">
        <AnimatePresence mode="wait" custom={direction}>
          {step === 0 && (
            <motion.div
              key="step-0"
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25 }}
              className="glass-dark rounded-3xl p-6 md:p-8"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="bg-primary/10 rounded-xl p-2.5">
                  <UserRound className="h-5 w-5 text-primary" />
                </div>
                <h1 className="font-display text-2xl font-bold text-foreground">About you</h1>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                The basics — so your calorie burn and coaching are tuned to you.
              </p>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-name">Name</Label>
                  <Input
                    id="ob-name"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-age">Age</Label>
                    <Input
                      id="ob-age"
                      type="number"
                      min={13}
                      max={100}
                      placeholder="25"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Gender</Label>
                    <Select value={gender} onValueChange={setGender}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                        <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-height">Height (cm)</Label>
                    <Input
                      id="ob-height"
                      type="number"
                      min={100}
                      max={250}
                      placeholder="175"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-weight">Weight (kg)</Label>
                    <Input
                      id="ob-weight"
                      type="number"
                      min={30}
                      max={300}
                      placeholder="75"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <Button variant="hero" className="w-full h-12 mt-8" onClick={() => go(1)}>
                Continue
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-1"
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25 }}
              className="glass-dark rounded-3xl p-6 md:p-8"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="bg-primary/10 rounded-xl p-2.5">
                  <Dumbbell className="h-5 w-5 text-primary" />
                </div>
                <h1 className="font-display text-2xl font-bold text-foreground">Your training</h1>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Where you're at and what you've got to work with.
              </p>

              <div className="space-y-6">
                <div className="space-y-2">
                  <Label>Fitness level</Label>
                  <div className="grid grid-cols-1 gap-2">
                    {LEVELS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLevel(l.id)}
                        className={`flex items-center gap-3 p-3.5 rounded-xl text-left transition-all ${
                          level === l.id
                            ? "gradient-primary text-primary-foreground shadow-glow"
                            : "glass hover:scale-[1.01]"
                        }`}
                      >
                        <l.icon
                          className={`h-5 w-5 flex-shrink-0 ${
                            level === l.id ? "text-primary-foreground" : "text-primary"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-bold ${
                              level === l.id ? "text-primary-foreground" : "text-foreground"
                            }`}
                          >
                            {l.id}
                          </p>
                          <p
                            className={`text-xs ${
                              level === l.id
                                ? "text-primary-foreground/80"
                                : "text-muted-foreground"
                            }`}
                          >
                            {l.blurb}
                          </p>
                        </div>
                        {level === l.id && <Check className="h-4 w-4 flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Training experience</Label>
                  <Select value={experience} onValueChange={setExperience}>
                    <SelectTrigger>
                      <SelectValue placeholder="How long have you trained?" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="< 1 year">&lt; 1 year</SelectItem>
                      <SelectItem value="1–3 years">1–3 years</SelectItem>
                      <SelectItem value="3+ years">3+ years</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between glass rounded-xl p-4">
                  <div>
                    <p className="text-sm font-bold text-foreground">Gym access</p>
                    <p className="text-xs text-muted-foreground">Do you train at a gym?</p>
                  </div>
                  <Switch checked={gymAccess} onCheckedChange={setGymAccess} />
                </div>

                <div className="space-y-2">
                  <Label>Home equipment</Label>
                  <div className="flex flex-wrap gap-2">
                    {EQUIPMENT.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleEquipment(item)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                          equipment.includes(item)
                            ? "gradient-primary text-primary-foreground shadow-glow"
                            : "glass text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <Button variant="hero-outline" className="h-12" onClick={() => go(-1)}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button variant="hero" className="flex-1 h-12" onClick={() => go(1)}>
                  Continue
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25 }}
              className="glass-dark rounded-3xl p-6 md:p-8"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="bg-primary/10 rounded-xl p-2.5">
                  <Trophy className="h-5 w-5 text-primary" />
                </div>
                <h1 className="font-display text-2xl font-bold text-foreground">Your goal</h1>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                What are we chasing? Your coach programs everything around this.
              </p>

              <div className="grid grid-cols-2 gap-2 mb-6">
                {GOALS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoal(g.id)}
                    className={`p-3.5 rounded-xl text-left transition-all ${
                      goal === g.id
                        ? "gradient-primary text-primary-foreground shadow-glow"
                        : "glass hover:scale-[1.02]"
                    }`}
                  >
                    <g.icon
                      className={`h-5 w-5 mb-2 ${
                        goal === g.id ? "text-primary-foreground" : "text-primary"
                      }`}
                    />
                    <p
                      className={`text-sm font-bold leading-tight ${
                        goal === g.id ? "text-primary-foreground" : "text-foreground"
                      }`}
                    >
                      {g.id}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug ${
                        goal === g.id ? "text-primary-foreground/80" : "text-muted-foreground"
                      }`}
                    >
                      {g.blurb}
                    </p>
                  </button>
                ))}
              </div>

              <div className="flex gap-3 mt-8">
                <Button variant="hero-outline" className="h-12" onClick={() => go(-1)}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button variant="hero" className="flex-1 h-12" onClick={finish} disabled={finishing}>
                  Start Training
                  <Sparkles className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
