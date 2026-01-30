import { Navigate } from "react-router";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "../../lib/supabaseClient";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const fetchSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setSession(session);

      if (session) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        setUser(user);
      }

      setLoading(false);
    };

    fetchSession();

    // Listen for auth changes (login/logout)
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);

        if (session) {
          supabase.auth
            .getUser()
            .then(({ data: { user } }) => setUser(user));
        } else {
          setUser(null);
        }
      }
    );

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, []);

  if (loading) return null; // replace with spinner if you want

  // 🚫 If no session, redirect to signin
  if (!session) return <Navigate to="/signin" replace />;

  // 🚫 If user exists but email not verified, redirect to verification page
  if (user && !user.email_confirmed_at) {
    return <Navigate to="/verify-email" replace />;
  }

  // ✅ All good — show dashboard or protected content
  return <>{children}</>;
}
