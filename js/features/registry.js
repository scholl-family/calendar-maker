// Feature plugin registry for future decorations (stickers, arrows, curved titles, patterned borders).
// Each feature can provide: { id, label, icon, renderLayer?, renderSide?, actions?, checkPrint? }
const features = [];

export function registerFeature(def) {
  if (!def || !def.id) throw new Error('Feature must have an id');
  const idx = features.findIndex((f) => f.id === def.id);
  if (idx >= 0) features[idx] = def;
  else features.push(def);
}

export function getFeatures() {
  return features;
}

export function getFeatureActions() {
  const map = {};
  for (const f of features) {
    if (f.actions) Object.assign(map, f.actions);
  }
  return map;
}
