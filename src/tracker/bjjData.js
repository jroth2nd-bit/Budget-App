export const positions = [
  'Standing', 'Guard — bottom', 'Guard — top', 'Half guard — bottom', 'Half guard — top',
  'Side control — bottom', 'Side control — top', 'Mount — bottom', 'Mount — top',
  'North-south — bottom', 'North-south — top', 'Back control — attacking', 'Back control — defending',
  'Turtle — bottom', 'Turtle — top', 'Knee-on-belly — bottom', 'Knee-on-belly — top',
  'Solo / Not applicable',
];
export const techniqueTypes = [
  'Submission', 'Escape', 'Sweep', 'Takedown', 'Guard pass', 'Reversal', 'Transition',
  'Control', 'Defense', 'Guard retention / recovery', 'Setup', 'Movement / Drill',
  'Grip / Tie', 'Striking', 'Self-defense',
];

const belts = ['white', 'blue', 'purple', 'brown', 'black'];
const isDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
export function validVideoUrl(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}
export function validateBjjData(value) {
  if (!isObject(value) || value.version !== 1 || typeof value.belt !== 'string' || !belts.includes(value.belt) ||
      typeof value.stripes !== 'number' || !Number.isInteger(value.stripes) || value.stripes < 0 || value.stripes > 4 ||
      typeof value.promotionDate !== 'string' || (value.promotionDate !== '' && !isDate(value.promotionDate)) || !Array.isArray(value.moves)) {
    throw new Error('The saved BJJ data is invalid.');
  }
  const ids = new Set();
  for (const move of value.moves) {
    if (!isObject(move) || typeof move.id !== 'string' || !move.id || ids.has(move.id) ||
        typeof move.name !== 'string' || !move.name.trim() || typeof move.position !== 'string' ||
        (move.position !== '' && !positions.includes(move.position)) ||
        typeof move.type !== 'string' || !techniqueTypes.includes(move.type) ||
        typeof move.notes !== 'string' || typeof move.source !== 'string' || typeof move.blackLotus !== 'boolean' ||
        typeof move.lastReviewed !== 'string' || (move.lastReviewed !== '' && !isDate(move.lastReviewed)) ||
        !Array.isArray(move.links) || !move.links.every(link =>
          isObject(link) && typeof link.label === 'string' && typeof link.url === 'string' && validVideoUrl(link.url))) {
      throw new Error('A saved BJJ move is invalid.');
    }
    ids.add(move.id);
  }
  return value;
}
