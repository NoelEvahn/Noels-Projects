// Catalogue of every "in this world" library item. Item shape: { id, cat, title, note, stage?, post?, build(ctx) -> Object3D | { obj, cam, update, post } }
// Each pack registers its own items in registry/<pack>.js; a broken pack only logs a warning.
export const ITEMS = [];
export const PACKS = ['core', 'monsters_a', 'monsters_b', 'monsters_c', 'people_props', 'sets', 'ice'];
for (const p of PACKS) {
  try { const m = await import(`./registry/${p}.js`); ITEMS.push(...m.ITEMS); } catch (e) { console.warn('pack failed to load:', p, e.message); }
}
