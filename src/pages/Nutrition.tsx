import { motion } from "framer-motion";
import { Flame, Droplets, UtensilsCrossed, Pill, Zap, HeartPulse, UserCog, ChevronRight, ShoppingCart, ExternalLink, Users } from "lucide-react";
import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/contexts/ProfileContext";
import { generateNutritionPlan, Supplement } from "@/lib/aiCoach";
import { getMyRecommendations } from "@/lib/db";

const CATEGORY_META: Record<Supplement["category"], { icon: typeof Zap; color: string; bg: string }> = {
  Performance: { icon: Zap, color: "text-primary", bg: "bg-primary/10" },
  Recovery: { icon: HeartPulse, color: "text-accent", bg: "bg-accent/10" },
  Health: { icon: Pill, color: "text-success", bg: "bg-success/10" },
};

function amazonSearchUrl(query: string): string {
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
}

function ShopLink({ query, label }: { query: string; label: string }) {
  return (
    <a
      href={amazonSearchUrl(query)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary hover:text-primary/80 bg-primary/10 rounded-full px-2 py-0.5 flex-shrink-0 transition-colors"
      aria-label={`Shop ${label} on Amazon`}
    >
      <ShoppingCart className="h-3 w-3" />
      Shop
    </a>
  );
}

export default function Nutrition() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const plan = useMemo(() => generateNutritionPlan(profile), [profile]);
  const { data: coachRecs = [] } = useQuery({
    queryKey: ["my-recommendations", user?.id],
    queryFn: getMyRecommendations,
    enabled: !!user,
  });

  const supplementsByCategory = useMemo(() => {
    const groups: Record<string, Supplement[]> = {};
    for (const s of plan.supplements) {
      (groups[s.category] ??= []).push(s);
    }
    return groups;
  }, [plan.supplements]);

  const missingStats = profile.weight_kg == null || profile.height_cm == null;

  const macros = [
    {
      label: "Protein",
      grams: plan.proteinG,
      kcal: plan.proteinG * 4,
      color: "text-primary",
      bar: "bg-primary",
      bg: "bg-primary/10",
    },
    {
      label: "Carbs",
      grams: plan.carbsG,
      kcal: plan.carbsG * 4,
      color: "text-accent",
      bar: "bg-accent",
      bg: "bg-accent/10",
    },
    {
      label: "Fat",
      grams: plan.fatG,
      kcal: plan.fatG * 9,
      color: "text-success",
      bar: "bg-success",
      bg: "bg-success/10",
    },
  ];

  const goalLine = profile.primary_goal
    ? `Dialed in for your ${profile.primary_goal.toLowerCase()} goal.`
    : "Set a goal in your profile and this plan adapts instantly.";

  return (
    <Layout>
      <div className="container px-4 py-8 pb-24 md:pb-8 max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">AI Nutrition Coach</p>
          <h1 className="font-display text-3xl font-bold text-foreground">Nutrition & Fuel</h1>
          <p className="text-muted-foreground text-sm mt-1">{goalLine}</p>
        </motion.div>

        {/* Incomplete stats banner */}
        {missingStats && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="mb-6"
          >
            <Link
              to="/profile"
              className="glass rounded-2xl p-4 border border-warning/30 bg-warning/5 flex items-center gap-3 hover:bg-warning/10 transition-colors"
            >
              <div className="bg-warning/10 rounded-lg p-2 flex-shrink-0">
                <UserCog className="h-4 w-4 text-warning" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">Using default estimates</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Add your height and weight to your profile for precise targets.
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground/50 flex-shrink-0" />
            </Link>
          </motion.div>
        )}

        {/* Calorie target + macros */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-6 mb-6 border border-primary/20 bg-primary/5"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="gradient-primary rounded-lg p-1.5">
              <Flame className="h-4 w-4 text-primary-foreground" />
            </div>
            <p className="text-xs font-bold text-foreground uppercase tracking-wider">Daily Target</p>
          </div>
          <div className="text-center mb-6">
            <p className="font-display text-5xl font-bold text-foreground leading-none">
              {plan.calorieTarget.toLocaleString()}
            </p>
            <p className="text-sm text-muted-foreground mt-2">kcal per day</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {macros.map((m, i) => (
              <motion.div
                key={m.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.07 }}
                className={`rounded-xl ${m.bg} p-3`}
              >
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{m.label}</p>
                <p className={`font-display text-xl font-bold ${m.color} mt-1`}>
                  {m.grams}
                  <span className="text-sm">g</span>
                </p>
                <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden mt-2">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.min(100, Math.round((m.kcal / plan.calorieTarget) * 100))}%`,
                    }}
                    transition={{ delay: 0.3 + i * 0.1, duration: 0.6, ease: "easeOut" }}
                    className={`h-full rounded-full ${m.bar}`}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground mt-1.5">
                  {Math.round((m.kcal / plan.calorieTarget) * 100)}% of kcal
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* From your coach */}
        {coachRecs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="glass rounded-2xl overflow-hidden mb-6 border border-accent/30 bg-accent/5"
          >
            <div className="p-5 border-b border-border/50 flex items-center gap-2">
              <Users className="h-4 w-4 text-accent" />
              <p className="text-sm font-semibold text-foreground">From Your Coach</p>
            </div>
            <div className="divide-y divide-border/50">
              {coachRecs.map((r) => (
                <div key={r.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{r.name}</p>
                    {r.note && <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{r.note}</p>}
                  </div>
                  <a
                    href={r.link || amazonSearchUrl(r.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent hover:text-accent/80 bg-accent/10 rounded-full px-2 py-0.5 flex-shrink-0"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Shop
                  </a>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Hydration */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl p-5 mb-6 flex items-center gap-4"
        >
          <div className="bg-primary/10 rounded-xl p-3 flex-shrink-0">
            <Droplets className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">Hydration Target</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              More on training days — add ~500ml per workout.
            </p>
          </div>
          <p className="font-display text-2xl font-bold text-primary flex-shrink-0">
            {plan.hydrationL}
            <span className="text-sm">L</span>
          </p>
        </motion.div>

        {/* Meal plan */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass rounded-2xl overflow-hidden mb-6"
        >
          <div className="p-5 border-b border-border/50 flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-accent" />
            <p className="text-sm font-semibold text-foreground">Today's Fuel Plan</p>
          </div>
          <div className="divide-y divide-border/50">
            {plan.meals.map((meal, i) => (
              <motion.div
                key={meal.name}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.07 }}
                className="p-4 flex items-start justify-between gap-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-foreground">{meal.name}</p>
                    <ShopLink query={meal.description} label={meal.name} />
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{meal.description}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-primary">{meal.protein}g</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">protein</p>
                  <p className="text-xs text-muted-foreground mt-1">{meal.kcal} kcal</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Supplements */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="glass rounded-2xl p-5 mb-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Pill className="h-4 w-4 text-success" />
            <p className="text-sm font-semibold text-foreground">Supplements</p>
            <span className="ml-auto text-xs text-muted-foreground">Tailored to your profile</span>
          </div>

          {(Object.keys(CATEGORY_META) as Supplement["category"][])
            .filter((cat) => supplementsByCategory[cat]?.length)
            .map((cat, i, arr) => {
              const meta = CATEGORY_META[cat];
              return (
                <div key={cat} className={i < arr.length - 1 ? "mb-5" : ""}>
                  <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${meta.color}`}>
                    {cat}
                  </p>
                  <div className="space-y-3">
                    {supplementsByCategory[cat].map((s) => (
                      <div key={s.name} className="flex items-start gap-3">
                        <div className={`${meta.bg} rounded-lg p-1.5 flex-shrink-0 mt-0.5`}>
                          <meta.icon className={`h-3.5 w-3.5 ${meta.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-foreground">{s.name}</p>
                            {s.budget && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-success bg-success/10 rounded-full px-1.5 py-0.5">
                                Budget pick
                              </span>
                            )}
                            <ShopLink query={s.name} label={s.name} />
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{s.why}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="text-[11px] text-muted-foreground/70 text-center leading-relaxed px-4"
        >
          General fitness guidance — not medical advice.
        </motion.p>
      </div>
    </Layout>
  );
}
