import { useEffect } from "react";
import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { StoreProvider } from "@/lib/store";
import { useAutoSync } from "@/lib/autoSync";
import { loadHsrPack } from "@/lib/hsrPack";
import { Toaster } from "sonner";
import { useReminders } from "@/lib/useReminders";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Explore from "@/pages/Explore";
import Characters from "@/pages/Characters";
import GamePage from "@/pages/GamePage";
import SettingsPage from "@/pages/Settings";

function Shell() {
  useReminders();
  useEffect(() => { loadHsrPack().catch(() => {}); }, []);
  useAutoSync();
  const loc = useLocation();
  return (
    <Layout>
      <AnimatePresence mode="wait">
        <motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }} className="min-h-full">
          <Routes location={loc}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/characters" element={<Characters />} />
            <Route path="/game/:gameId" element={<GamePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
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
