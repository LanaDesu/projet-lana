// Data pack: Honkai: Star Rail. Character identity only; material costs not bundled (unverified) -> manual.
export const META = { game: "hsr", version: "3.x", updated: "2026-01", source: "Identité des personnages uniquement — coûts à compléter ou via pack de données", costsVerified: false };

export const CHARACTERS = [
  { id: "seele", name: "Seele", rarity: 5, element: "Quantique", weapon: "Chasse", role: "DPS principal" },
  { id: "kafka", name: "Kafka", rarity: 5, element: "Foudre", weapon: "Nihilité", role: "DoT" },
  { id: "acheron", name: "Acheron", rarity: 5, element: "Foudre", weapon: "Nihilité", role: "DPS principal" },
  { id: "firefly", name: "Firefly", rarity: 5, element: "Feu", weapon: "Destruction", role: "DPS Rupture" },
  { id: "ruanmei", name: "Ruan Mei", rarity: 5, element: "Glace", weapon: "Harmonie", role: "Support" },
  { id: "fuxuan", name: "Fu Xuan", rarity: 5, element: "Quantique", weapon: "Préservation", role: "Tank" },
  { id: "huohuo", name: "Huohuo", rarity: 5, element: "Vent", weapon: "Abondance", role: "Soigneur" },
  { id: "pela", name: "Pela", rarity: 4, element: "Glace", weapon: "Nihilité", role: "Debuff" },
  { id: "tingyun", name: "Tingyun", rarity: 4, element: "Foudre", weapon: "Harmonie", role: "Support" },
  { id: "gallagher", name: "Gallagher", rarity: 4, element: "Feu", weapon: "Abondance", role: "Soigneur" },
];

export const TEMPLATE = [
  { name: "Matériau d'ascension (boss Stagnant Shadow)", category: "Ascension", source: "Ombre stagnante — 30 énergie" , energyPerRun: 30 },
  { name: "Matériau de Traces (Calice d'or)", category: "Traces", source: "Calice d'or — 10 énergie/vague", energyPerRun: 10 },
  { name: "Matériau commun (Calice cramoisi)", category: "Traces", source: "Calice cramoisi — 10 énergie/vague", energyPerRun: 10 },
  { name: "Matériau d'Écho de guerre", category: "Traces", source: "Écho de guerre — 30 énergie (3/sem.)", energyPerRun: 30 },
  { name: "Livres d'EXP (Guide du voyageur)", category: "Niveau", source: "Calice d'or (EXP)", energyPerRun: 10 },
  { name: "Crédits", category: "Niveau", source: "Calice d'or (Crédits)", energyPerRun: 10 },
  { name: "Matériaux du Cône de lumière", category: "Cône de lumière", source: "Calice d'or / Calice cramoisi", energyPerRun: 10 },
];
