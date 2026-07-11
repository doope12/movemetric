import { useState } from "react";
import { motion } from "framer-motion";
import { Battery, BedDouble, Flame, Timer, Target, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { saveCheckIn } from "@/lib/db";

interface WorkoutCheckInProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onComplete: () => void;
}

const ENERGY_LABELS = ["Drained", "Low", "Okay", "Good", "Charged"];
const SORENESS_LABELS = ["Fresh", "Slight", "Noticeable", "Sore", "Very sore"];
const DURATIONS = [15, 30, 45, 60];
const GOALS = ["Strength", "Sweat", "Recovery", "Quick pump"];

function ScaleRow({
  value,
  onChange,
  labels,
  activeClass,
}: {
  value: number;
  onChange: (v: number) => void;
  labels: string[];
  activeClass: string;
}) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-11 rounded-xl font-display text-lg font-bold transition-all ${
              value === n
                ? `${activeClass} text-primary-foreground shadow-glow scale-105`
                : "glass text-muted-foreground hover:text-foreground hover:scale-105"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-1.5 text-center font-medium">
        {labels[value - 1]}
      </p>
    </div>
  );
}

export default function WorkoutCheckIn({ open, onOpenChange, onComplete }: WorkoutCheckInProps) {
  const [energy, setEnergy] = useState(3);
  const [sleepHours, setSleepHours] = useState(7.5);
  const [soreness, setSoreness] = useState(2);
  const [durationMin, setDurationMin] = useState(30);
  const [goal, setGoal] = useState("Strength");

  const handleSubmit = async () => {
    await saveCheckIn({
      energy,
      sleep_hours: sleepHours,
      soreness,
      duration_min: durationMin,
      goal_today: goal,
    });
    onComplete();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-dark border-border/50 max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-bold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Daily Check-In
          </DialogTitle>
          <DialogDescription>
            30 seconds — your AI coach builds today's workout around how you actually feel.
          </DialogDescription>
        </DialogHeader>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6 pt-2"
        >
          {/* Energy */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Battery className="h-4 w-4 text-success" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Energy
              </p>
            </div>
            <ScaleRow
              value={energy}
              onChange={setEnergy}
              labels={ENERGY_LABELS}
              activeClass="gradient-primary"
            />
          </div>

          {/* Sleep */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BedDouble className="h-4 w-4 text-clinical" />
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Sleep last night
                </p>
              </div>
              <p className="font-display text-lg font-bold text-foreground">
                {sleepHours}
                <span className="text-xs text-muted-foreground font-semibold ml-0.5">h</span>
              </p>
            </div>
            <Slider
              value={[sleepHours]}
              onValueChange={(v) => setSleepHours(v[0])}
              min={0}
              max={12}
              step={0.5}
            />
          </div>

          {/* Soreness */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-warning" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Soreness
              </p>
            </div>
            <ScaleRow
              value={soreness}
              onChange={setSoreness}
              labels={SORENESS_LABELS}
              activeClass="gradient-primary"
            />
          </div>

          {/* Available time */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-primary" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Time available
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDurationMin(d)}
                  className={`h-11 rounded-xl text-sm font-bold transition-all ${
                    durationMin === d
                      ? "gradient-primary text-primary-foreground shadow-glow scale-105"
                      : "glass text-muted-foreground hover:text-foreground hover:scale-105"
                  }`}
                >
                  {d}m
                </button>
              ))}
            </div>
          </div>

          {/* Goal */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-destructive" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Today's goal
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`h-11 rounded-xl text-sm font-bold transition-all ${
                    goal === g
                      ? "gradient-primary text-primary-foreground shadow-glow scale-[1.02]"
                      : "glass text-muted-foreground hover:text-foreground hover:scale-[1.02]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <Button variant="hero" className="w-full h-12 text-base" onClick={handleSubmit}>
            Build My Workout
            <Sparkles className="h-4 w-4 ml-2" />
          </Button>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
