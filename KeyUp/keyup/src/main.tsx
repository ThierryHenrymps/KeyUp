import "./styles/keyup.css";
import App from "./App";
import { AuthProvider } from "./auth/AuthProvider";
import { createRoot } from "react-dom/client";
import { StrictMode } from "react";

// A pagina nao e renderizada no servidor (o #root chega vazio), entao usamos createRoot e nao hydrateRoot.
const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <AuthProvider>
        <App />
      </AuthProvider>
    </StrictMode>,
  );
} else {
  console.error("Root container not found");
}
