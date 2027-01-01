// Criterion 1+4: one clear sheet layout — hack left, big true-circle house right,
// uniform pixels-per-metre through the whole scoring zone so rings stay round.
export const sheetLayoutTrueCircleHouse = {
  canvasW: 1280, canvasH: 800,
  houseCentreX: 1048, houseCentreY: 404, pxPerMetre: 90,
  hackScreenX: 64, sheetTop: 98, sheetBottom: 710, sheetLeft: 24, sheetRight: 1256,
};
export const houseGeometryInMetres = {
  teeX: 34.75, houseRadius: 1.83, eightFootRadius: 1.22, fourFootRadius: 0.61,
  buttonRadius: 0.15, farHogX: 28.35, nearHogX: 6.4, backLineX: 36.58,
  sheetHalfWidth: 3.4, stoneRadius: 0.19, deliveryX: 1.2,
};
export const teamColoursHighContrastAtShrinkSize = {
  red: { name: 'RED', main: '#d7263d', dark: '#8f1224', light: '#ff6b7a', disc: '#e63950' },
  blue: { name: 'BLUE', main: '#1464c8', dark: '#0a3d7d', light: '#4da3ff', disc: '#1b74e4' },
};
export const shotCallsDrawGuardFreezeHitPeel = [
  { id: 'guard', label: 'GUARD', weight: 7.9, blurb: 'Stop in front of the house' },
  { id: 'draw', label: 'DRAW', weight: 8.45, blurb: 'Slide into the house' },
  { id: 'freeze', label: 'FREEZE', weight: 8.3, blurb: 'Rest touching a stone' },
  { id: 'hit', label: 'HIT', weight: 9.9, blurb: 'Take a stone out, stay' },
  { id: 'peel', label: 'PEEL', weight: 11.4, blurb: 'Blast it out, roll away' },
];
export const weightGaugeZonesGuardDrawHit = [
  { upTo: 8.2, label: 'GUARD', colour: '#2e9e6b' },
  { upTo: 9.0, label: 'DRAW', colour: '#f2b134' },
  { upTo: 12.6, label: 'HIT', colour: '#d7263d' },
];
export const matchOptionsEndsAndDifficulty = {
  endsChoices: [4, 8], stonesPerTeam: 8,
  difficulties: ['Club', 'League', 'Skip'],
};
// Screen mapping: delivery half is compressed, scoring zone is uniform scale.
export function worldToScreen(x, y) {
  const L = sheetLayoutTrueCircleHouse, H = houseGeometryInMetres;
  let sx;
  if (x >= H.farHogX) sx = L.houseCentreX + (x - H.teeX) * L.pxPerMetre;
  else {
    const hogScreen = L.houseCentreX + (H.farHogX - H.teeX) * L.pxPerMetre;
    sx = L.hackScreenX + (x / H.farHogX) * (hogScreen - L.hackScreenX);
  }
  return { x: sx, y: L.houseCentreY + y * L.pxPerMetre };
}
export function localScaleAt(x) {
  const H = houseGeometryInMetres, L = sheetLayoutTrueCircleHouse;
  if (x >= H.farHogX) return L.pxPerMetre;
  const hogScreen = L.houseCentreX + (H.farHogX - H.teeX) * L.pxPerMetre;
  return (hogScreen - L.hackScreenX) / H.farHogX;
}
export function stoneScreenRadius(x) {
  // Stones grow as they approach (delivery compression reads as distance),
  // then sit at a big readable size in the house.
  const t = Math.min(1, Math.max(0, x / houseGeometryInMetres.farHogX));
  return 12.5 + t * 6.5;
}
