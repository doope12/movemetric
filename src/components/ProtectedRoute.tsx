import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth, Role } from "@/contexts/AuthContext";

export default function ProtectedRoute({
  children,
  allow,
}: {
  children: ReactNode;
  allow?: Role[];
}) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen bg-background" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allow && role && !allow.includes(role)) {
    return <Navigate to={role === "coach" ? "/coach" : "/home"} replace />;
  }

  return <>{children}</>;
}