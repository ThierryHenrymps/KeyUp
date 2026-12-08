import { useEffect } from "react";
import KeyUpLanding from "./pages/KeyUpLanding";
import Dashboard from "./dash/Dashboard";
import Login from "./pages/Login";
import { useAuth } from "./auth/authContext";
import { navigate, usePathname } from "./lib/router";

const isDashboard = (path: string) => path.startsWith("/app") || path.startsWith("/dashboard");

export default function App() {
  const pathname = usePathname();
  const { session } = useAuth();

  // Rotas do cofre exigem sessão; quem já está logado não precisa ver o login.
  useEffect(() => {
    if (isDashboard(pathname) && !session) navigate("/login", { replace: true });
    if ((pathname === "/login" || pathname === "/register") && session) navigate("/dashboard", { replace: true });
  }, [pathname, session]);

  if (isDashboard(pathname)) return session ? <Dashboard /> : null;
  if (pathname === "/login") return <Login mode="login" />;
  if (pathname === "/register") return <Login mode="register" />;
  return <KeyUpLanding />;
}
