const PS = {
  genshin: "iex ((New-Object System.Net.WebClient).DownloadString('https://gist.githubusercontent.com/MadeBaruna/1d75c1d37d19eca71591ec8a31178235/raw/getlink.ps1'))",
  hsr: "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-Expression (New-Object Net.WebClient).DownloadString(\"https://gist.githubusercontent.com/Star-Rail-Station/2512df54c4f35d399cc9abbde665e8f0/raw/get_warp_link_os.ps1?cachebust=srs\")",
};

function AutoSync({ gameId, gs }) {
  const { state, update } = useStore();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  const desktop = isDesktop();
  const run = async (manual) => {
    setBusy("Recherche du lien…");
    try {
      const r = await syncGame(gameId, () => state, update, manual ? link : "", (n) => setBusy(`${n} vœux récupérés…`));
      toast.success(`Pity synchronisée · ${r.added} nouveau(x) vœu(x)`, { description: `${r.total} vœux conservés. Compteurs mis à jour.` });
      setLink("");
    } catch (e) { syncError(update, gameId, e); toast.error("Synchronisation impossible", { description: e.message }); }
    setBusy("");
  };
  const a = gs.autoSync;
  return (
    <div className="p-3 rounded-xl border space-y-2" style={{ borderColor: "var(--line)" }} data-testid="auto-sync">
      <div className="flex items-center gap-2 flex-wrap"><RefreshCw size={16} className="accent" /><span className="font-semibold">Récupération automatique de la pity</span>
        <span className={`chip ${desktop ? "chip-ok" : "chip-warn"}`} data-testid="auto-sync-mode">{desktop ? "Application Windows : automatique" : "Navigateur : lien à coller"}</span></div>
      <div className="text-xs muted">
        {gameId === "p5x"
          ? "Ouvrez l'historique des invocations dans P5X (PC) : l'application lit le lien dans le journal du jeu (méthode lufel.net / P5X_Gacha_Link), puis l'envoie au service communautaire p5x.iant.kr utilisé par lufel.net pour lire l'historique."
          : "Ouvrez l'historique des vœux dans le jeu : l'application lit le lien temporaire (authkey, ~24 h) dans le cache du jeu, comme paimon.moe, puis interroge l'API officielle en lecture seule."}
        {" "}Synchronisation au lancement, chaque jour et à la fermeture du jeu. Aucun mot de passe.
      </div>
      <button className="btn btn-primary btn-sm w-full" disabled={!!busy || (!desktop && !gs.historyLink)} onClick={() => run(false)} data-testid="auto-sync-btn">{busy || (desktop ? "Synchroniser maintenant" : "Resynchroniser avec le dernier lien")}</button>
      <div className="flex gap-2"><input className="inp text-xs" placeholder={gameId === "p5x" ? "https://euweb.p5xjpupd.com/… (lien d'historique)" : "https://…getGachaLog?authkey=…"} value={link} onChange={(e) => setLink(e.target.value)} data-testid="official-api-link" />
        <button className="btn btn-sm" disabled={!link || !!busy} onClick={() => run(true)} data-testid="official-api-btn">Utiliser ce lien</button></div>
      {PS[gameId] && !desktop && (
        <details className="text-xs"><summary className="cursor-pointer accent" data-testid="powershell-toggle">Obtenir le lien via PowerShell (Windows)</summary>
          <p className="muted mt-1">Script communautaire ({gameId === "genshin" ? "paimon.moe" : "Star Rail Station"}) : il lit le cache du jeu et copie le lien. Ouvrez l'historique dans le jeu, puis collez ceci dans PowerShell :</p>
          <div className="flex gap-2 mt-1"><code className="inp text-[10px] break-all !h-auto">{PS[gameId]}</code><button className="btn btn-sm" onClick={() => { navigator.clipboard?.writeText(PS[gameId]); toast("Commande copiée"); }} data-testid="copy-powershell"><Copy size={13} /></button></div>
        </details>
      )}
      <div className="text-[11px]" data-testid="auto-sync-status">{a ? <span style={{ color: a.ok ? "var(--ok)" : "var(--warn)" }}>{a.ok ? "✓" : "!"} {new Date(a.at).toLocaleString("fr-FR")} · {a.msg}</span> : <span className="muted">Jamais synchronisé automatiquement</span>}</div>
    </div>
  );
}

function SyncPanel({ gameId, gs }) {
  const { update } = useStore();
  const ref = useRef();
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const parsed = parseWishFile(await readJSONFile(f), gameId);
      update((s) => { applyWishes(s, gameId, parsed, "import de fichier"); });
      toast.success("Historique importé", { description: "Pity mise à jour pour les bannières présentes dans le fichier. Historique conservé (fusion sans doublons)." });
    } catch (err) { toast.error(err.message); }
  };
  return (
    <Section title="Synchronisation" testid="sync-section">
      <div className="space-y-3 text-sm">
        <AutoSync gameId={gameId} gs={gs} />
        <div className="flex items-start gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--line)" }}>
          <FileUp size={18} className="accent mt-0.5" />
          <div className="flex-1">
            <div className="font-semibold">Import d'un fichier d'historique</div>
            <div className="text-xs muted">{gameId === "p5x" ? "Export JSON de lufel.net (Pull Tracker › Exporter)." : "UIGF v3/v4 ou SRGF (paimon.moe, Star Rail Station, Starward…)."} Fusion sans doublons.</div>
          </div>
          <button className="btn btn-sm" onClick={() => ref.current.click()} data-testid="import-wish-btn">Importer</button>
          <input ref={ref} type="file" accept=".json" hidden onChange={onFile} data-testid="import-wish-input" />
        </div>
        {gs.wishes?.length > 0 && <div className="text-xs" data-testid="wish-import-summary">Historique conservé : <b>{gs.wishes.length}</b> vœux (consultable dans Bannières › Mes vœux).</div>}
        <div className="text-xs muted">Dernière synchronisation : <span className="font-mono">{gs.lastSync ? `${new Date(gs.lastSync.at).toLocaleString("fr-FR")} · ${gs.lastSync.method}` : "jamais"}</span>.</div>
      </div>
    </Section>
  );
}

