import { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Link2, Trash2 } from "lucide-react";
import { useMedia, putMedia, putMediaFromUrl, delMedia } from "@/lib/media";

// Upload / URL / remove control for one media slot, with preview.
export default function MediaSlot({ mkey, label, aspect = "16/9", testid, compact = false }) {
  const url = useMedia(mkey);
  const ref = useRef();
  const [link, setLink] = useState("");
  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { await putMedia(mkey, f); toast.success(`${label} enregistré localement`); } catch (err) { toast.error(err.message); }
  };
  const onUrl = async () => {
    if (!/^https?:\/\//.test(link)) return toast.error("Lien invalide");
    try { await putMediaFromUrl(mkey, link); setLink(""); toast.success(`${label} téléchargé et mis en cache`); } catch (err) { toast.error(err.message); }
  };
  return (
    <div className="space-y-2" data-testid={testid}>
      <div className="label">{label}</div>
      <div className="rounded-lg overflow-hidden border flex items-center justify-center" style={{ aspectRatio: aspect, borderColor: "var(--line)", background: "color-mix(in srgb, var(--text) 4%, transparent)", maxHeight: compact ? 80 : 180 }}>
        {url ? <img src={url} alt={label} className="w-full h-full object-contain" /> : <span className="text-[11px] muted p-2 text-center">Aucune image officielle importée</span>}
      </div>
      <div className="flex gap-1.5">
        <button className="btn btn-sm" onClick={() => ref.current.click()} data-testid={`${testid}-upload`}><ImagePlus size={13} /> Fichier</button>
        {url && <button className="btn btn-sm btn-danger" onClick={() => delMedia(mkey)} data-testid={`${testid}-remove`}><Trash2 size={13} /></button>}
        <input ref={ref} type="file" accept="image/*" hidden onChange={onFile} data-testid={`${testid}-input`} />
      </div>
      {!compact && (
        <div className="flex gap-1.5">
          <input className="inp !py-1 text-xs" placeholder="ou lien direct vers l'image officielle" value={link} onChange={(e) => setLink(e.target.value)} data-testid={`${testid}-url`} />
          <button className="btn btn-sm" onClick={onUrl} data-testid={`${testid}-url-btn`}><Link2 size={13} /></button>
        </div>
      )}
    </div>
  );
}
