import { useEffect } from "react";
import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { StoreProvider, useStore } from "@/lib/store";
import { fetchBannerDb, mergeDb, SOURCES, SCHEMA } from "@/lib/bannerData";
import { loadHsrPack } from "@/lib/hsrPack";
import { Toaster } from "sonner";
import { useReminders } from "@/lib/useReminders";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import GamePage from "@/pages/GamePage";
import SettingsPage from "@/pages/Settings";

function useAutoBannerUpdate() {
  const { state, update } = useStore();
  useEffect(() => {
    for (const id of Object.keys(SOURCES)) {
      const db = state.games[id].bannerDb;
      if (db && db.source === SOURCES[id].label && db.schema === SCHEMA[id] && Date.now() - new Date(db.updatedAt) < 3 * 86400000) continue;
      fetchBannerDb(id).then((next) => update((s) => { s.games[id].bannerDb = mergeDb(s.games[id].bannerDb, next); })).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Shell() {
  useReminders();
  useEffect(() => { loadHsrPack().catch(() => {}); }, []);
  useAutoBannerUpdate();
  const loc = useLocation();
  return (
    <Layout>
      <AnimatePresence mode="wait">
        <motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }} className="min-h-full">
          <Routes location={loc}>
            <Route path="/" element={<Dashboard />} />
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
