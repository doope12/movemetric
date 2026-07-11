import { Link, useLocation } from "react-router-dom";
import { Home, Dumbbell, BarChart3, User, Users, Apple } from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";

const navItems = [
  { path: "/home", label: "Home", icon: Home },
  { path: "/exercises", label: "Exercises", icon: Dumbbell },
  { path: "/progress", label: "Progress", icon: BarChart3 },
  { path: "/nutrition", label: "Nutrition", icon: Apple },
  { path: "/my-coach", label: "Coach", icon: Users },
  { path: "/profile", label: "Profile", icon: User },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top bar */}
      <header className="glass sticky top-0 z-50 border-b border-border/50">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/home" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="MoveMetric" className="h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-1">
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                    location.pathname === item.path
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              ))}
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 glass border-t border-border/50 z-50">
        <div className="flex items-center justify-around h-16">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-colors",
                location.pathname === item.path
                  ? "text-primary"
                  : "text-muted-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
