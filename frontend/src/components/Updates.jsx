import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RefreshCw, Download, Undo2 } from "lucide-react";

const api = () => window.gachadesk?.updates;
const LABEL = { checking: "Recherche de mise à jour…", uptodate: "À jour", error: "Mise à jour impossible", dev: "Mode développement" };

// desktop auto-update status (GitHub releases); web version shows the local-data notice only
export function UpdatePanel() {
  const [u, setU] = useState(null);
  useEffect(() => {
    if (!api()) return;
    api().get().then(setU);
    return api().onStatus((p) => {
      setU(p);
      if (p.state === "ready") toast.success(`Mise à jour v${p.next} prête`, { description: "Téléchargée et vérifiée. Redémarrez pour l'installer (vos données sont conservées).", duration: 15000 });
    });
  }, []);
  if (!api() || !u) return <div className="text-[10px] muted px-3 pt-3" data-testid="app-version">Données stockées localement · version web</div>;
  const rollback = async () => {
    if (!window.confirm("Revenir à la version précédente ? Vos données et comptes liés sont conservés.")) return;
    try { toast(`Téléchargement de ${await api().rollback()}…`, { description: "Redémarrez une fois le téléchargement terminé." }); }
    catch (e) { toast.error("Retour arrière impossible", { description: e.message }); }
  };
  return (
    <div className="px-3 pt-3 space-y-1.5 text-[10px]" data-testid="update-panel">
      <div className="muted" data-testid="app-version">Données locales · v{u.version}</div>
      <div data-testid="update-status" title={u.error || ""}>
        {u.state === "downloading" ? `Téléchargement v${u.next} · ${u.percent || 0} %` : u.state === "ready" ? `v${u.next} prête` : LABEL[u.state] || ""}
        {u.note ? ` · ${u.note}` : ""}
      </div>
      <div className="flex gap-1 flex-wrap">
        {u.state === "ready"
          ? <button className="chip chip-ok hover:opacity-80" onClick={() => api().install()} data-testid="update-install-btn"><Download size={11} /> Redémarrer</button>
          : <button className="chip hover:opacity-80" onClick={() => api().check()} disabled={u.state === "checking" || u.state === "downloading"} data-testid="update-check-btn"><RefreshCw size={11} /> Vérifier</button>}
        <button className="chip hover:opacity-80" onClick={rollback} data-testid="update-rollback-btn"><Undo2 size={11} /> Version préc.</button>
      </div>
    </div>
  );
}
