import { HashRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { StoreProvider } from "@/lib/store";
import { useReminders } from "@/lib/useReminders";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import GamePage from "@/pages/GamePage";
import SettingsPage from "@/pages/Settings";

function Shell() {
  useReminders();
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/game/:gameId" element={<GamePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
      <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: "#141721", border: "1px solid rgba(255,255,255,.08)", color: "#e9ebf2" } }} />
    </StoreProvider>
  );
}
