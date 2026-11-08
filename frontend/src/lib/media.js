import { useEffect, useState } from "react";

// Local media library (IndexedDB) for user-supplied official artwork, logos, portraits and icons.
const DB = "gachadesk-media", STORE = "files";
const listeners = new Set();
const urls = new Map();

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result);
    t.onerror = () => rej(t.error);
  });
}

export const normKey = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
export const mediaKey = (game, kind, name = "") => `${game}:${kind}${name ? `:${normKey(name)}` : ""}`;

const emit = (key) => { const u = urls.get(key); if (u) URL.revokeObjectURL(u); urls.delete(key); listeners.forEach((l) => l(key)); };

export async function putMedia(key, blob) {
  if (!blob.type.startsWith("image/")) throw new Error("Le fichier n'est pas une image");
  if (blob.size > 15 * 1024 * 1024) throw new Error("Image trop lourde (max 15 Mo)");
  await tx("readwrite", (s) => s.put(blob, key));
  emit(key);
}

export async function putData(key, obj) { await tx("readwrite", (s) => s.put(obj, `data:${key}`)); }
export async function getData(key) { return tx("readonly", (s) => s.get(`data:${key}`)); }

export async function delMedia(key) { await tx("readwrite", (s) => s.delete(key)); emit(key); }

export async function getMediaUrl(key) {
  if (urls.has(key)) return urls.get(key);
  const blob = await tx("readonly", (s) => s.get(key));
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(key, u);
  return u;
}

export async function listMedia(prefix) {
  const keys = await tx("readonly", (s) => s.getAllKeys());
  return (keys || []).filter((k) => k.startsWith(prefix));
}

// Downloads an image from a URL the user provides (official site), then caches it locally.
export async function putMediaFromUrl(key, url) {
  let r;
  try { r = await fetch(url, { mode: "cors" }); } catch { throw new Error("Le site bloque le téléchargement direct : enregistrez l'image puis importez le fichier."); }
  if (!r.ok) throw new Error(`Image inaccessible (${r.status})`);
  await putMedia(key, await r.blob());
}

export function useMedia(key) {
  const [url, setUrl] = useState(urls.get(key) || null);
  useEffect(() => {
    let alive = true;
    const load = () => getMediaUrl(key).then((u) => alive && setUrl(u)).catch(() => alive && setUrl(null));
    load();
    const l = (k) => { if (k === key) load(); };
    listeners.add(l);
    return () => { alive = false; listeners.delete(l); };
  }, [key]);
  return url;
}

export function useMediaCount(prefix) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const load = () => listMedia(prefix).then((k) => setN(k.length)).catch(() => {});
    load();
    listeners.add(load);
    return () => listeners.delete(load);
  }, [prefix]);
  return n;
}
