import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { AuthProvider } from "./context/AuthContext";
import { ConnectivityProvider } from "./context/ConnectivityContext";
import { ThemeProvider, initializeTheme } from "./context/ThemeContext";
import { ToastProvider } from "./components/ui/Toast";
import { ConfirmProvider } from "./components/ui/ConfirmDialog";
import "./fonts";
import { initLanguage } from "./i18n";
import "./index.css";
import "./utils/install"; // listens for the browser's install offer from the first moment

initializeTheme();

// Load the saved language first so the app never flashes in the wrong one.
initLanguage().finally(() => {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <AuthProvider>
        <ConnectivityProvider>
          <ThemeProvider>
            <ToastProvider>
              <ConfirmProvider>
                <RouterProvider router={router} />
              </ConfirmProvider>
            </ToastProvider>
          </ThemeProvider>
        </ConnectivityProvider>
      </AuthProvider>
    </React.StrictMode>,
  );
});
