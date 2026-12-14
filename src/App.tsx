import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { ClientAuthProvider } from "@/contexts/ClientAuthContext";
import { MotionConfig } from "motion/react";
import Index from "./pages/Index";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";

const AdminPage = lazy(() => import("./pages/Admin"));
const Dashboard = lazy(() => import("@/components/admin/Dashboard").then(m => ({ default: m.Dashboard })));
const Bookings = lazy(() => import("@/components/admin/Bookings").then(m => ({ default: m.Bookings })));
const Customers = lazy(() => import("@/components/admin/Customers").then(m => ({ default: m.Customers })));
const Money = lazy(() => import("@/components/admin/Money").then(m => ({ default: m.Money })));
const Activity = lazy(() => import("@/components/admin/Activity").then(m => ({ default: m.Activity })));
const Settings = lazy(() => import("@/components/admin/Settings").then(m => ({ default: m.Settings })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ClientAuthProvider>
    <MotionConfig reducedMotion="user">
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <HashRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Index />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/setup" element={<Navigate to="/admin" replace />} />

          {/* Admin section — AdminPage wraps all sub-routes in AdminProvider + AdminGuard */}
          <Route path="/admin" element={
            <Suspense fallback={<p role="status" className="p-8 text-center">Loading admin console…</p>}>
              <AdminPage />
            </Suspense>
          }>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="bookings"  element={<Bookings />} />
            <Route path="customers" element={<Customers />} />
            <Route path="money"     element={<Money />} />
            <Route path="activity"  element={<Activity />} />
            <Route path="settings"  element={<Settings />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </HashRouter>
    </TooltipProvider>
    </MotionConfig>
    </ClientAuthProvider>
  </QueryClientProvider>
);

export default App;
