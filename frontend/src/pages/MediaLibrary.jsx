import { useRef } from "react";
import { toast } from "sonner";
import { FolderUp } from "lucide-react";
import { GAMES, GAME_IDS } from "@/lib/games";
import { putMedia, mediaKey, useMediaCount } from "@/lib/media";
import MediaSlot from "@/components/MediaSlot";
import { Section } from "@/components/kit";

function Bulk({ id, kind, label }) {
  const ref = useRef();
  const n = useMediaCount(`${id}:${kind}:`);
  const onFiles = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    let ok = 0;
    for (const f of files) {
      const name = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
      try { await putMedia(mediaKey(id, kind, name), f); ok++; } catch { /* skip non-image */ }
    }
    toast.success(`${ok} image(s) enregistrée(s)`, { description: "Associées par nom de fichier (ex. « Hu Tao.png »)." });
  };
  return (
    <div className="flex items-center gap-2 text-sm">
      <button className="btn btn-sm" onClick={() => ref.current.click()} data-testid={`bulk-${id}-${kind}`}><FolderUp size={13} /> {label}</button>
      <span className="text-xs muted">{n} en cache</span>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={onFiles} data-testid={`bulk-${id}-${kind}-input`} />
    </div>
  );
}

export default function MediaLibrary() {
  return (
    <Section title="Médiathèque officielle" testid="media-library">
      <p className="text-xs muted mb-4">
        L'application n'embarque aucune image : les artworks, logos et portraits sont la propriété de leurs éditeurs. Importez les visuels officiels
        (ex. fonds d'écran et kits presse des sites officiels de Genshin Impact, Honkai: Star Rail et Persona 5: The Phantom X) depuis un fichier ou un lien direct.
        Ils sont mis en cache sur cet appareil et fonctionnent hors ligne. Sans image, un fond sobre et le nom du jeu sont affichés.
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {GAME_IDS.map((id) => (
          <div key={id} className="p-4 rounded-xl border space-y-4" style={{ borderColor: "var(--line)", "--accent": GAMES[id].accent }} data-testid={`media-card-${id}`}>
            <div className="font-display font-semibold accent">{GAMES[id].name}</div>
            <MediaSlot mkey={mediaKey(id, "bg")} label="Fond d'écran (artwork officiel)" testid={`media-${id}-bg`} />
            <MediaSlot mkey={mediaKey(id, "logo")} label="Logo officiel" aspect="3/1" testid={`media-${id}-logo`} />
            <div className="space-y-2">
              <div className="label">Portraits & icônes (import groupé)</div>
              <Bulk id={id} kind="char" label="Portraits personnages / armes" />
              <Bulk id={id} kind="item" label="Icônes matériaux" />
              <p className="text-[11px] muted">Nommez chaque fichier comme le personnage, l'arme ou le matériau (ex. « Raiden Shogun.png », « Philosophies de la Lumière.png »).</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
