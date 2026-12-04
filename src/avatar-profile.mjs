import { SHAPES, EXPRESSIONS, COLOR_BY_ID } from '@norbert_bodziony/bloub';

// Independently implemented seed compatibility using the standard FNV-1a hash.
// Shapes, expressions and artwork come from the MIT-licensed Bloub package.
const legacyShapes = SHAPES.slice(0, 11).map(shape => shape.id);
const replacementShapes = legacyShapes.filter(id => id !== 'goutte');
const namedShapes = new Set(SHAPES.slice(11).map(shape => shape.id));
const colorNames = ['rouge', 'orange', 'ambre', 'vert', 'turquoise', 'bleu', 'violet', 'rose'];
const colorFor = name => COLOR_BY_ID.get(name).hex;
const hueColors = new Map([
  [0, colorFor('rouge')], [30, colorFor('orange')], [55, colorFor('ambre')],
  [100, '#8ece34'], [150, colorFor('vert')], [185, colorFor('turquoise')],
  [215, colorFor('bleu')], [245, '#5d67ee'], [280, colorFor('violet')], [320, colorFor('rose')],
]);

function seedHash(input) {
  let value = 0x811c9dc5;
  for (let position = 0; position < input.length; position++) {
    value = Math.imul(value ^ input.charCodeAt(position), 0x01000193);
  }
  return value >>> 0;
}

export function bloubAvatarProfile(seed, hue = null, color = null) {
  const value = String(seed || 'example');
  const encoded = value.split(':').slice(-3);
  const alias = encoded.length === 3 && ['face', 'flat'].includes(encoded[1]) && /^\d+$/.test(encoded[2])
    && namedShapes.has(encoded[0]) ? encoded[0] : undefined;
  let shape = alias || legacyShapes[seedHash(value + ':shape') % legacyShapes.length];
  if (shape === 'goutte') shape = replacementShapes[seedHash(value + ':shape:replacement') % replacementShapes.length];
  const selectedColor = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
    ? color : hueColors.get(hue) || colorFor(colorNames[seedHash(value + ':color') % colorNames.length]);
  return { shape, expression: EXPRESSIONS[seedHash(value + ':expression') % EXPRESSIONS.length].id, color: selectedColor };
}
