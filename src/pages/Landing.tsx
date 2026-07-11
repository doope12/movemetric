import { motion } from "framer-motion";
import { Link, Navigate } from "react-router-dom";
import { ChevronRight, ArrowRight, Dumbbell, Flame, Sparkles, LineChart, Users, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { getPublicStats } from "@/lib/db";
import ThemeToggle from "@/components/ThemeToggle";

const staticStats = [
  { value: "30fps", label: "real-time pose tracking from any webcam" },
  { value: "10+", label: "camera-tracked exercises in the library" },
];

const features = [
  {
    num: "01",
    title: "Live Rep Counting & Form Scores",
    description:
      "Your webcam tracks 33 body landmarks in real time. Every rep is counted automatically and scored 0–100 — depth, tempo, lockout, and left/right balance included.",
    icon: Dumbbell,
    highlight: true,
  },
  {
    num: "02",
    title: "An AI Coach That Adapts",
    description:
      "Check in before each session and MoveMetric builds today's workout around your energy, sleep, and soreness — then progresses you the moment your form earns it.",
    icon: Sparkles,
  },
  {
    num: "03",
    title: "Nutrition & Recovery Guidance",
    description:
      "Calorie and macro targets built from your goal, meal ideas that fit a real budget, and recovery recommendations tuned to the fatigue your camera actually detected.",
    icon: Flame,
  },
  {
    num: "04",
    title: "A Dashboard Built for Coaches",
    description:
      "Trainers see every client's form scores, workout streaks, and flagged notes in one place — assign workout plans and clients see them instantly.",
    icon: LineChart,
  },
];

export default function Landing() {
  const { user, role, loading } = useAuth();
  const statsQuery = useQuery({ queryKey: ["public-stats"], queryFn: getPublicStats });

  if (!loading && user) {
    return <Navigate to={role === "coach" ? "/coach" : "/home"} replace />;
  }

  const heroStats = [
    ...staticStats,
    {
      value: statsQuery.data ? statsQuery.data.total_users.toLocaleString() : "—",
      label: "athletes training with MoveMetric",
    },
    {
      value: statsQuery.data ? statsQuery.data.total_workouts.toLocaleString() : "—",
      label: "camera-tracked workouts logged",
    },
  ];

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 glass-dark">
        <div className="container flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="MoveMetric" className="h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle className="text-white/80 hover:text-white hover:bg-white/10" />
            <Button variant="ghost" className="text-white hover:bg-white/10" asChild>
              <Link to="/login">
                <LogIn className="h-4 w-4 mr-1.5" />
                Sign In
              </Link>
            </Button>
            <Button className="gradient-primary text-primary-foreground border-0" asChild>
              <Link to="/login?mode=signup">Sign Up</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative gradient-hero overflow-hidden min-h-screen flex items-center">
        {/* Grid overlay */}
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `linear-gradient(hsl(195 85% 50% / 0.3) 1px, transparent 1px), linear-gradient(90deg, hsl(195 85% 50% / 0.3) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />
        {/* Glow orbs */}
        <div className="absolute top-1/4 left-1/3 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full bg-primary/8 blur-[80px]" />

        <div className="container relative z-10 px-4 py-24 md:py-36">
          <div className="max-w-5xl">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5 mb-8"
            >
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse-slow" />
              <span className="text-primary text-sm font-medium tracking-wide">AI-Powered Form Tracking</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="font-display text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[1.05] mb-6"
            >
              Your AI<br />
              fitness coach.{" "}
              <span className="gradient-text">Every rep,<br />scored live.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-sm font-medium tracking-widest text-primary/80 uppercase mb-10"
            >
              Real-time form feedback through your webcam.{" "}
              <span className="text-primary">No wearables. No guesswork. Just better lifting.</span>
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-wrap gap-3"
            >
              <Button
                size="lg"
                className="gradient-primary text-primary-foreground border-0 text-base px-8 py-6 shadow-glow hover:opacity-90 font-medium"
                asChild
              >
                <Link to="/login?mode=signup&role=user">
                  Get Started
                  <ChevronRight className="ml-1 h-5 w-5" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-base px-8 py-6 border-white/20 bg-white text-foreground hover:bg-white/90"
                asChild
              >
                <Link to="/login?mode=signup&role=coach">
                  <Users className="mr-2 h-5 w-5" />
                  I'm a Coach
                </Link>
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Why MoveMetric */}
      <section className="py-24 bg-background">
        <div className="container px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-3xl mb-16"
          >
            <div className="flex items-center gap-2 mb-4">
              <Flame className="h-5 w-5 text-primary" />
              <span className="text-sm font-semibold text-primary uppercase tracking-widest">Train Smarter</span>
            </div>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-6">
              Most apps count workouts.{" "}
              <span className="text-primary">MoveMetric watches them.</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16">
            {heroStats.map((stat, i) => (
              <motion.div
                key={stat.value}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="glass rounded-2xl p-6 border-l-4 border-primary/60"
              >
                <p className="font-display text-4xl font-bold text-foreground mb-2">{stat.value}</p>
                <p className="text-sm text-muted-foreground leading-snug">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature cards */}
      <section className="py-24 bg-background">
        <div className="container px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-xs font-bold text-primary uppercase tracking-widest mb-3">Everything In One Place</p>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
              Built to make every rep count
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Camera-verified training, adaptive coaching, and fuel for the work — for athletes and their coaches.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-5">
            {features.map((feature, i) => (
              <motion.div
                key={feature.num}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className={`glass rounded-2xl p-6 group hover:shadow-glow transition-all duration-500 ${feature.highlight ? "border-primary/40 bg-primary/5 shadow-glow" : ""}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="font-display text-5xl font-bold text-border/60 group-hover:text-primary/20 transition-colors">
                    {feature.num}
                  </span>
                  <div className={`rounded-xl p-2.5 ${feature.highlight ? "gradient-primary" : "bg-primary/10"}`}>
                    <feature.icon className={`h-5 w-5 ${feature.highlight ? "text-primary-foreground" : "text-primary"}`} />
                  </div>
                </div>
                <h3 className="font-display font-semibold text-lg text-foreground mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                {feature.highlight && (
                  <div className="mt-3 inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-semibold px-2.5 py-1 rounded-full">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse-slow" />
                    The MoveMetric difference
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 gradient-hero relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-primary/15 blur-[80px] rounded-full" />
        <div className="container px-4 relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="font-display text-2xl md:text-3xl font-semibold text-white/70 mb-4">
              "It's like having a coach watching every single rep."
            </p>
            <p className="text-lg text-white/50 mb-10 max-w-xl mx-auto">
              All you need is a webcam.
            </p>
            <Button
              size="lg"
              className="gradient-primary text-primary-foreground border-0 text-base px-10 py-6 shadow-glow hover:opacity-90 font-medium"
              asChild
            >
              <Link to="/login?mode=signup&role=user">
                Start Training Free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-border bg-background">
        <div className="container px-4 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="MoveMetric" className="h-6 w-auto" />
            <span className="text-muted-foreground/60">·</span>
            <span>Your AI Fitness Coach</span>
          </div>
          <p>© 2026 MoveMetric · Train with intelligence</p>
        </div>
      </footer>
    </div>
  );
}
