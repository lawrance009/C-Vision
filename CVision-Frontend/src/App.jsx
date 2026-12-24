import { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./components/ui/Toast";
import ProtectedRoute from "./components/ProtectedRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Jobs from "./pages/Jobs";
import TemplateSelection from "./pages/TemplateSelection";
import CVBuilder from "./pages/CVBuilder";
import AnalyzeCV from "./pages/AnalyzeCV";
import Account from "./pages/Account";
import Privacy from "./pages/Privacy";

/** A short cross-fade between pages, so navigation never jumps. */
function Page({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

const guarded = (el) => (
  <ProtectedRoute>
    <Page>{el}</Page>
  </ProtectedRoute>
);

function AnimatedRoutes() {
  const location = useLocation();

  // New page, start at the top (but leave in-page #anchor jumps alone).
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  // Pages inside the app share a shell; key by top-level path so the shell doesn't remount
  // when only the query string changes (e.g. ?cvId=).
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Page><Landing /></Page>} />
        <Route path="/login" element={<Page><Login /></Page>} />
        <Route path="/signup" element={<Page><Signup /></Page>} />
        <Route path="/privacy" element={<Page><Privacy /></Page>} />
        <Route path="/dashboard" element={guarded(<Dashboard />)} />
        <Route path="/build" element={<Navigate to="/templates" replace />} />
        <Route path="/templates" element={guarded(<TemplateSelection />)} />
        <Route path="/build/:layout" element={guarded(<CVBuilder />)} />
        <Route path="/analyze" element={guarded(<AnalyzeCV />)} />
        <Route path="/jobs" element={guarded(<Jobs />)} />
        <Route path="/account" element={guarded(<Account />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <AnimatedRoutes />
          </Router>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
