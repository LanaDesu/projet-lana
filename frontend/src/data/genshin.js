// Data pack: Genshin Impact. Costs = official in-game totals (character ascension 1→90 and talents 1→10).
export const META = { game: "genshin", version: "5.x", updated: "2026-01", source: "Coûts d'élévation et d'aptitudes du jeu (totaux connus)" };

export const LEVELS = [
  { id: "1", lv: 1, ph: 0 }, { id: "20", lv: 20, ph: 0 }, { id: "20+", lv: 20, ph: 1 }, { id: "40", lv: 40, ph: 1 },
  { id: "40+", lv: 40, ph: 2 }, { id: "50", lv: 50, ph: 2 }, { id: "50+", lv: 50, ph: 3 }, { id: "60", lv: 60, ph: 3 },
  { id: "60+", lv: 60, ph: 4 }, { id: "70", lv: 70, ph: 4 }, { id: "70+", lv: 70, ph: 5 }, { id: "80", lv: 80, ph: 5 },
  { id: "80+", lv: 80, ph: 6 }, { id: "90", lv: 90, ph: 6 },
];
export const EXP_CUM = { 1: 0, 20: 120175, 40: 698500, 50: 1277600, 60: 2131725, 70: 3327650, 80: 4939525, 90: 8362650 };

// per ascension phase (1..6): gem tier/qty, boss, local, common tier/qty, mora
export const ASCENSION = [
  { gem: [0, 1], boss: 0, local: 3, common: [0, 3], mora: 20000 },
  { gem: [1, 3], boss: 2, local: 10, common: [0, 15], mora: 40000 },
  { gem: [1, 6], boss: 4, local: 20, common: [1, 12], mora: 60000 },
  { gem: [2, 3], boss: 8, local: 30, common: [1, 18], mora: 80000 },
  { gem: [2, 6], boss: 12, local: 45, common: [2, 12], mora: 100000 },
  { gem: [3, 6], boss: 20, local: 60, common: [2, 24], mora: 120000 },
];
// talent level 2..10: book tier/qty, common tier/qty, weekly, crown, mora
export const TALENT = [
  { book: [0, 3], common: [0, 6], weekly: 0, crown: 0, mora: 12500 },
  { book: [1, 2], common: [1, 3], weekly: 0, crown: 0, mora: 17500 },
  { book: [1, 4], common: [1, 4], weekly: 0, crown: 0, mora: 25000 },
  { book: [1, 6], common: [1, 6], weekly: 0, crown: 0, mora: 30000 },
  { book: [1, 9], common: [1, 9], weekly: 0, crown: 0, mora: 37500 },
  { book: [2, 4], common: [2, 4], weekly: 1, crown: 0, mora: 120000 },
  { book: [2, 6], common: [2, 6], weekly: 1, crown: 0, mora: 260000 },
  { book: [2, 12], common: [2, 9], weekly: 2, crown: 0, mora: 450000 },
  { book: [2, 16], common: [2, 12], weekly: 2, crown: 1, mora: 700000 },
];

export const GEMS = {
  Pyro: "agate agnidus", Hydro: "lazurite varunada", Electro: "améthyste vajrada", Cryo: "jade shivada",
  Anemo: "turquoise vayuda", Geo: "topaze prithiva", Dendro: "émeraude nagadus",
};
export const GEM_TIERS = ["Éclat", "Fragment", "Morceau", "Pierre"];

export const BOOKS = {
  "Liberté": { region: "Mondstadt", domain: "Forsaken Rift", days: [1, 4] },
  "Résistance": { region: "Mondstadt", domain: "Forsaken Rift", days: [2, 5] },
  "Poésie": { region: "Mondstadt", domain: "Forsaken Rift", days: [3, 6] },
  "Prospérité": { region: "Liyue", domain: "Taishan Mansion", days: [1, 4] },
  "Diligence": { region: "Liyue", domain: "Taishan Mansion", days: [2, 5] },
  "Or": { region: "Liyue", domain: "Taishan Mansion", days: [3, 6] },
  "Lumière": { region: "Inazuma", domain: "Violet Court", days: [3, 6] },
  "Ingéniosité": { region: "Sumeru", domain: "Steeple of Ignorance", days: [2, 5] },
};
export const BOOK_TIERS = ["Enseignements", "Guide", "Philosophies"];

export const COMMONS = {
  slime: ["Slime Condensate", "Slime Secretions", "Slime Concentrate"],
  insignia: ["Treasure Hoarder Insignia", "Silver Raven Insignia", "Golden Raven Insignia"],
  nectar: ["Whopperflower Nectar", "Shimmering Nectar", "Energy Nectar"],
  handguard: ["Old Handguard", "Kageuchi Handguard", "Famed Handguard"],
  spores: ["Fungal Spores", "Luminescent Pollen", "Crystalline Cyst Dust"],
};

export const CHARACTERS = [
  { id: "hutao", name: "Hu Tao", rarity: 5, element: "Pyro", weapon: "Lance", role: "DPS principal", book: "Diligence", boss: { name: "Juvenile Jade", from: "Primo Geovishap" }, weekly: { name: "Shard of a Foul Legacy", from: "Childe" }, local: "Silk Flower", common: "nectar" },
  { id: "raiden", name: "Raiden Shogun", rarity: 5, element: "Electro", weapon: "Lance", role: "DPS / Batterie", book: "Lumière", boss: { name: "Storm Beads", from: "Thunder Manifestation" }, weekly: { name: "Molten Moment", from: "La Signora" }, local: "Amakumo Fruit", common: "handguard" },
  { id: "zhongli", name: "Zhongli", rarity: 5, element: "Geo", weapon: "Lance", role: "Bouclier / Support", book: "Or", boss: { name: "Basalt Pillar", from: "Geo Hypostasis" }, weekly: { name: "Tusk of Monoceros Caeli", from: "Childe" }, local: "Cor Lapis", common: "slime" },
  { id: "kazuha", name: "Kaedehara Kazuha", rarity: 5, element: "Anemo", weapon: "Épée", role: "Support / Regroupement", book: "Diligence", boss: { name: "Marionette Core", from: "Maguu Kenki" }, weekly: { name: "Gilded Scale", from: "Azhdaha" }, local: "Sea Ganoderma", common: "insignia" },
  { id: "nahida", name: "Nahida", rarity: 5, element: "Dendro", weapon: "Catalyseur", role: "DPS secondaire", book: "Ingéniosité", boss: { name: "Quelled Creeper", from: "Electro Regisvine" }, weekly: { name: "Puppet Strings", from: "Seigneur de la Sagesse (Scaramouche)" }, local: "Kalpalata Lotus", common: "spores" },
  { id: "ganyu", name: "Ganyu", rarity: 5, element: "Cryo", weapon: "Arc", role: "DPS principal", book: "Diligence", boss: { name: "Hoarfrost Core", from: "Cryo Hypostasis" }, weekly: { name: "Shadow of the Warrior", from: "Childe" }, local: "Qingxin", common: "nectar" },
  { id: "bennett", name: "Bennett", rarity: 4, element: "Pyro", weapon: "Épée", role: "Soigneur / Buff ATQ", book: "Résistance", boss: { name: "Everflame Seed", from: "Pyro Regisvine" }, weekly: { name: "Dvalin's Plume", from: "Stormterror" }, local: "Windwheel Aster", common: "insignia" },
  { id: "xiangling", name: "Xiangling", rarity: 4, element: "Pyro", weapon: "Lance", role: "DPS secondaire", book: "Diligence", boss: { name: "Everflame Seed", from: "Pyro Regisvine" }, weekly: { name: "Dvalin's Claw", from: "Stormterror" }, local: "Jueyun Chili", common: "slime" },
];

// community-common recommendations (explained). Only provided where well established.
export const BUILDS = {
  hutao: {
    weapons: [
      { tier: "Optimale", name: "Staff of Homa (5★)", why: "PV% + DGT CRIT, synergie directe avec la conversion PV→ATQ." },
      { tier: "Accessible", name: "Dragon's Bane (4★)", why: "Maîtrise élémentaire élevée, idéal pour les réactions Vaporisation/Fonte." },
      { tier: "Économique", name: "White Tassel (3★)", why: "Bonus d'attaque normale, facile à raffiner au max." },
    ],
    artifacts: { set: "Sorcière des flammes ardentes (4p) ou Réminiscence nostalgique (4p)", main: "Sablier PV%/ME · Coupe Bonus DGT Pyro · Diadème CRIT", subs: "Taux CRIT, DGT CRIT, PV%, ME" },
  },
  raiden: {
    weapons: [
      { tier: "Optimale", name: "Engulfing Lightning (5★)", why: "Recharge d'énergie convertie en ATQ, cœur de son kit." },
      { tier: "Accessible", name: "The Catch (4★, pêche)", why: "Gratuite et raffinable au max, bonus DGT et taux CRIT du déchaînement." },
      { tier: "Économique", name: "Favonius Lance (4★)", why: "Génère des particules pour toute l'équipe." },
    ],
    artifacts: { set: "Emblème du destin brisé (4p)", main: "Sablier RE%/ATQ% · Coupe DGT Électro/ATQ% · Diadème CRIT", subs: "Taux CRIT, DGT CRIT, RE%, ATQ%" },
  },
  zhongli: {
    weapons: [
      { tier: "Optimale", name: "Staff of Homa (5★)", why: "PV% renforce le bouclier." },
      { tier: "Accessible", name: "Favonius Lance (4★)", why: "Recharge d'énergie pour l'équipe." },
      { tier: "Économique", name: "Black Tassel (3★)", why: "PV% en statistique secondaire, bouclier plus solide." },
    ],
    artifacts: { set: "Ténacité du Millelith (4p)", main: "Sablier PV% · Coupe PV% · Diadème PV%", subs: "PV%, RE%" },
  },
  bennett: {
    weapons: [
      { tier: "Optimale", name: "Aquila Favonia (5★)", why: "ATQ de base élevée : son buff dépend de l'ATQ de base." },
      { tier: "Accessible", name: "Sapwood Blade (4★, forge)", why: "Forgeable, RE% utile pour un déchaînement fréquent." },
      { tier: "Économique", name: "Favonius Sword (4★)", why: "Particules d'énergie supplémentaires." },
    ],
    artifacts: { set: "Noblesse Oblige (4p)", main: "Sablier RE%/PV% · Coupe PV% · Diadème Bonus de soins", subs: "RE%, PV%" },
  },
};
