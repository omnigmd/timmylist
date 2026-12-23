// AREDL's pack tiers (names and gradients). The Timmylist stores silver/cobalt for AREDL's Gold/Ruby.
export const TIERS: { key: string; label: string; bg: string }[] = [
  { key: "iron", label: "Iron Tier", bg: "linear-gradient(25deg, rgba(186,169,175,1) 0%, rgba(246,246,246,1) 50%, rgba(186,169,175,1) 100%)" },
  { key: "silver", label: "Gold Tier", bg: "linear-gradient(25deg, rgba(255,155,92,1) 0%, rgba(255,239,128,1) 50%, rgba(255,155,92,1) 100%)" },
  { key: "cobalt", label: "Ruby Tier", bg: "linear-gradient(25deg, rgba(219,46,79,1) 0%, rgba(248,132,103,1) 50%, rgba(219,46,79,1) 100%)" },
  { key: "sapphire", label: "Sapphire Tier", bg: "linear-gradient(25deg, rgba(84,54,208,1) 0%, rgba(81,162,227,1) 50%, rgba(84,54,208,1) 100%)" },
  { key: "pearl", label: "Pearl Tier", bg: "linear-gradient(25deg, rgba(211,142,103,1) 0%, rgba(252,222,182,1) 50%, rgba(211,142,103,1) 100%)" },
  { key: "diamond", label: "Diamond Tier", bg: "linear-gradient(25deg, rgba(136,181,255,1) 0%, rgba(237,254,255,1) 45%, rgba(255,255,255,1) 50%, rgba(226,246,255,1) 55%, rgba(136,181,255,1) 100%)" },
];
export const tierOf = (k: string) => TIERS.find((t) => t.key === (k || "").toLowerCase()) || TIERS[0];
export const packSlug = (name: string) => encodeURIComponent(name);
export const TEXT_SHADOW = "1px 1px 2px rgba(0, 0, 0, 0.5), 1px 1px 2px rgba(0, 0, 0, 0.5), 1px 1px 2px rgba(0, 0, 0, 0.5)";
