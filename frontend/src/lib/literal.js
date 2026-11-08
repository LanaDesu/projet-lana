// Safe parser for JS/TS object literals (no eval): converts to JSON then JSON.parse.
export function extractLiteral(text, varName, direct = false) {
  const at = text.indexOf(varName);
  if (at < 0) throw new Error(`Variable ${varName} introuvable`);
  const m = (direct ? /([[{])/ : /=\s*([[{])/).exec(text.slice(at + (direct ? varName.length : 0)));
  if (m && direct) m.index += varName.length;
  if (!m) throw new Error("Littéral introuvable");
  let i = at + m.index + m[0].length - 1;
  let out = "", depth = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (ch === "/" && text[i + 1] === "/") { while (i < n && text[i] !== "\n") i++; continue; }
    if (ch === "/" && text[i + 1] === "*") { const e = text.indexOf("*/", i + 2); if (e < 0) throw new Error("Commentaire non terminé"); i = e + 2; continue; }
    if (ch === "'" || ch === '"' || ch === "`") {
      let j = i + 1, s = "";
      while (j < n && text[j] !== ch) { if (text[j] === "\\") { s += text[j + 1]; j += 2; } else s += text[j++]; }
      out += JSON.stringify(s); i = j + 1; continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i; while (j < n && /[\w$]/.test(text[j])) j++;
      const word = text.slice(i, j);
      let k = j; while (/\s/.test(text[k])) k++;
      out += text[k] === ":" ? JSON.stringify(word) : word; i = j; continue;
    }
    if (ch === "{" || ch === "[") depth++;
    if (ch === "}" || ch === "]") { depth--; out = out.replace(/,\s*$/, ""); }
    out += ch; i++;
    if (depth === 0) break;
  }
  if (depth !== 0) throw new Error("Données tronquées");
  return JSON.parse(out);
}
