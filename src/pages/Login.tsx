import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Users, UserRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth, Role } from "@/contexts/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import { toast } from "sonner";

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { signUp, signIn } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">(
    params.get("mode") === "signup" ? "signup" : "signin"
  );
  const [role, setRole] = useState<Role>(params.get("role") === "coach" ? "coach" : "user");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [coachBio, setCoachBio] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      toast.error("Fill in your name, email, and a password of at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      await signUp(email.trim(), password, fullName.trim(), role, coachBio.trim() || undefined);
      toast.success("Account created!");
      navigate(role === "user" ? "/onboarding" : "/coach");
    } catch (err: any) {
      toast.error(err.message ?? "Sign up failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignIn() {
    if (!email.trim() || !password) {
      toast.error("Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const r = await signIn(email.trim(), password);
      navigate(r === "coach" ? "/coach" : "/home");
    } catch (err: any) {
      toast.error(err.message ?? "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen gradient-hero flex items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass-dark rounded-3xl p-6 md:p-8"
      >
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="flex items-center gap-2 w-fit">
            <img src="/logo.png" alt="MoveMetric" className="h-9 w-auto" />
          </Link>
          <ThemeToggle className="text-white/70 hover:text-white hover:bg-white/10" />
        </div>

        <Tabs value={mode} onValueChange={(v) => setMode(v as "signin" | "signup")}>
          <TabsList className="w-full grid grid-cols-2 mb-6">
            <TabsTrigger value="signin">Sign In</TabsTrigger>
            <TabsTrigger value="signup">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="signin" className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="si-email">Email</Label>
              <Input
                id="si-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="si-password">Password</Label>
              <Input
                id="si-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                onKeyDown={(e) => e.key === "Enter" && handleSignIn()}
              />
            </div>
            <Button variant="hero" className="w-full h-12 mt-2" onClick={handleSignIn} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign In<ArrowRight className="h-4 w-4 ml-2" /></>}
            </Button>
          </TabsContent>

          <TabsContent value="signup" className="space-y-4">
            <div className="space-y-2">
              <Label>I am a...</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole("user")}
                  className={`flex flex-col items-start gap-1.5 p-3.5 rounded-xl text-left transition-all ${
                    role === "user" ? "gradient-primary text-primary-foreground shadow-glow" : "glass hover:scale-[1.02]"
                  }`}
                >
                  <UserRound className={`h-5 w-5 ${role === "user" ? "text-primary-foreground" : "text-primary"}`} />
                  <p className={`text-sm font-bold ${role === "user" ? "text-primary-foreground" : "text-foreground"}`}>
                    Athlete
                  </p>
                  <p className={`text-[11px] leading-snug ${role === "user" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    Train and track your own workouts
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setRole("coach")}
                  className={`flex flex-col items-start gap-1.5 p-3.5 rounded-xl text-left transition-all ${
                    role === "coach" ? "gradient-primary text-primary-foreground shadow-glow" : "glass hover:scale-[1.02]"
                  }`}
                >
                  <Users className={`h-5 w-5 ${role === "coach" ? "text-primary-foreground" : "text-primary"}`} />
                  <p className={`text-sm font-bold ${role === "coach" ? "text-primary-foreground" : "text-foreground"}`}>
                    Coach
                  </p>
                  <p className={`text-[11px] leading-snug ${role === "coach" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    Train and coach real clients
                  </p>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="su-name">Full name</Label>
              <Input id="su-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-email">Email</Label>
              <Input
                id="su-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-password">Password</Label>
              <Input
                id="su-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>
            {role === "coach" && (
              <div className="space-y-1.5">
                <Label htmlFor="su-bio">Short bio (shown to athletes)</Label>
                <Textarea
                  id="su-bio"
                  value={coachBio}
                  onChange={(e) => setCoachBio(e.target.value)}
                  placeholder="Certified strength coach, 8 years training powerlifters and general fitness clients..."
                />
              </div>
            )}
            <Button variant="hero" className="w-full h-12 mt-2" onClick={handleSignUp} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create Account<ArrowRight className="h-4 w-4 ml-2" /></>}
            </Button>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}