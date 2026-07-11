import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProfileProvider } from "@/contexts/ProfileContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import Index from "./pages/Index";
import Exercises from "./pages/Exercises";
import Session from "./pages/Session";
import Summary from "./pages/Summary";
import Progress from "./pages/Progress";
import Nutrition from "./pages/Nutrition";
import Profile from "./pages/Profile";
import MyCoach from "./pages/MyCoach";
import NotFound from "./pages/NotFound";
import CoachDashboard from "./pages/coach/CoachDashboard";
import CoachClients from "./pages/coach/CoachClients";
import CoachClientView from "./pages/coach/CoachClientView";

const queryClient = new QueryClient();

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />

      {/* Athlete routes */}
      <Route path="/onboarding" element={<ProtectedRoute allow={["user"]}><Onboarding /></ProtectedRoute>} />
      <Route path="/home" element={<ProtectedRoute allow={["user"]}><Index /></ProtectedRoute>} />
      <Route path="/exercises" element={<ProtectedRoute allow={["user"]}><Exercises /></ProtectedRoute>} />
      <Route path="/session/:exerciseId" element={<ProtectedRoute allow={["user"]}><Session /></ProtectedRoute>} />
      <Route path="/summary" element={<ProtectedRoute allow={["user"]}><Summary /></ProtectedRoute>} />
      <Route path="/progress" element={<ProtectedRoute allow={["user"]}><Progress /></ProtectedRoute>} />
      <Route path="/nutrition" element={<ProtectedRoute allow={["user"]}><Nutrition /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute allow={["user"]}><Profile /></ProtectedRoute>} />
      <Route path="/my-coach" element={<ProtectedRoute allow={["user"]}><MyCoach /></ProtectedRoute>} />

      {/* Coach routes */}
      <Route path="/coach" element={<ProtectedRoute allow={["coach"]}><CoachDashboard /></ProtectedRoute>} />
      <Route path="/coach/clients" element={<ProtectedRoute allow={["coach"]}><CoachClients /></ProtectedRoute>} />
      <Route path="/coach/client/:clientId" element={<ProtectedRoute allow={["coach"]}><CoachClientView /></ProtectedRoute>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <ProfileProvider>
              <AppRoutes />
            </ProfileProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;