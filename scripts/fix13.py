p = '/app/frontend/src/pages/game/ResourcesTab.jsx'
s = open(p).read()
a = s.index('function OfficialApi(')
b = s.index('function History(')
new = open('/app/scripts/fix13_sync.jsx').read()
s = s[:a] + new + s[b:]
s = s.replace('import { CloudOff, FileUp, Plus, Save, Trash2 } from "lucide-react";', 'import { Copy, FileUp, Plus, RefreshCw, Save, Trash2 } from "lucide-react";')
s = s.replace('import { parseWishFile, mergeWishes, wishStats } from "@/lib/importers";\nimport { setOwned } from "@/lib/goalOps";\n', 'import { parseWishFile } from "@/lib/importers";\nimport { applyWishes, syncGame, syncError, isDesktop } from "@/lib/autoSync";\n')
s = s.replace('import { fetchOfficialHistory } from "@/lib/officialApi";\n', '')
open(p, 'w').write(s)
q = '/app/frontend/src/App.js'
t = open(q).read().replace('import { StoreProvider, useStore } from "@/lib/store";', 'import { StoreProvider } from "@/lib/store";')
open(q, 'w').write(t)
print("ok")
