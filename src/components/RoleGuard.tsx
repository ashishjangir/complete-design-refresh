import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth, defaultRoutePath, type Role } from "@/lib/auth";

type Props = {
  allow: Role[];
  children: React.ReactNode;
};

/**
 * Simple client-side role guard. Redirects to /login if unauthenticated, or
 * to the user's home dashboard if authenticated but not allowed for this area.
 */
export function RoleGuard({ allow, children }: Props) {
  const { ready, isAuthenticated, role } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready) return;
    if (!isAuthenticated) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (role && !allow.includes(role)) {
      navigate({ to: defaultRoutePath(role), replace: true });
    }
  }, [ready, isAuthenticated, role, allow, navigate]);

  if (!ready || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (role && !allow.includes(role)) return null;
  return <>{children}</>;
}
