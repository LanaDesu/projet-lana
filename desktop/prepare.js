const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "frontend", "build");
const dst = path.join(__dirname, "web");
if (!fs.existsSync(src)) throw new Error("Build web introuvable : lancez d'abord npm run build:web");
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log("Interface copiée dans desktop/web");
