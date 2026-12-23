// AREDL's NLW tiers (hardest first) and the colours it draws them in (list borders and NLW View section headers).
export const NLW_TIERS = ["Merciless", "Excruciating", "Inexorable", "Catastrophic", "Terrifying", "Relentless", "Remorseless", "Extreme", "Insane", "Very Hard", "Hard", "Medium", "Easy", "Beginner", "Fuck"] as const;
export const NLW_TEXT: Record<string, string> = {
  Merciless: "text-lime-300", Excruciating: "text-amber-200", Inexorable: "text-orange-300", Catastrophic: "text-red-400", Terrifying: "text-fuchsia-300",
  Relentless: "text-violet-400", Remorseless: "text-purple-600", Extreme: "text-fuchsia-500", Insane: "text-red-600", "Very Hard": "text-amber-500",
  Hard: "text-yellow-300", Medium: "text-lime-400", Easy: "text-teal-300", Beginner: "text-blue-500", Fuck: "text-red-500",
};
export const NLW_BORDER: Record<string, string> = {
  Merciless: "border-lime-300 hover:border-lime-200", Excruciating: "border-amber-200 hover:border-amber-100", Inexorable: "border-orange-300 hover:border-orange-200",
  Catastrophic: "border-red-400 hover:border-red-300", Terrifying: "border-fuchsia-300 hover:border-fuchsia-200", Relentless: "border-violet-400 hover:border-violet-300",
  Remorseless: "border-purple-600 hover:border-purple-500", Extreme: "border-fuchsia-500 hover:border-fuchsia-400", Insane: "border-red-600 hover:border-red-500",
  "Very Hard": "border-amber-500 hover:border-amber-400", Hard: "border-yellow-300 hover:border-yellow-200", Medium: "border-lime-400 hover:border-lime-300",
  Easy: "border-teal-300", Beginner: "border-blue-500 hover:border-blue-400", Fuck: "border-red-500 hover:border-red-400",
};
