import KeyUpLanding from "./pages/KeyUpLanding";
import Dashboard from "./dash/Dashboard";
import Login from "./pages/Login";

export default function App() {
  const pathname = window.location.pathname;
  
  // Dashboard routes
  if (pathname.startsWith("/app") || pathname.startsWith("/dashboard")) {
    return <Dashboard />;
  }
  
  // Login route
  if (pathname === "/login") {
    return <Login />;
  }
  
  // Default: Landing page
  return <KeyUpLanding />;
}