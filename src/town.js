export const TOWN_DECORATIONS = [
  { id: "garden", name: "Wildflower garden", icon: "🌼", at: 3 },
  { id: "path", name: "Stepping-stone path", icon: "🪨", at: 6 },
  { id: "lanterns", name: "Town lanterns", icon: "🏮", at: 10 },
  { id: "fountain", name: "Little fountain", icon: "⛲", at: 15 },
];

export function getTownUnlocks(buildingCount) {
  return TOWN_DECORATIONS.filter((decoration) => buildingCount >= decoration.at);
}

export function getNextTownUnlock(buildingCount) {
  return TOWN_DECORATIONS.find((decoration) => buildingCount < decoration.at);
}

export function getTownSeason(date = new Date()) {
  const month = date.getUTCMonth();
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "autumn";
  return "winter";
}
