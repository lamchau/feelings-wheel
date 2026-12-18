export const palettePaper = [255, 248, 239];
const paperMix = 0.6;
const ink = '#211b28';

// Colors sampled from the supplied reference before applying the pastel tint.
const familyColors = {
  fearful: [63, 166, 187],
  angry: [114, 104, 185],
  disgusted: [171, 106, 187],
  sad: [204, 103, 131],
  happy: [225, 117, 97],
  surprised: [228, 157, 56],
  bad: [75, 192, 153],
};

const palette = new Map(Object.entries(familyColors).map(([id, rgb]) => {
  const channels = rgb.map((channel, index) => Math.round(channel + (palettePaper[index] - channel) * paperMix));
  return [id, { fill: `rgb(${channels.join(', ')})`, ink }];
}));

export function moodColors(familyId) {
  return palette.get(familyId);
}

export function applyMoodColors(element, familyId) {
  const { fill, ink } = moodColors(familyId);
  element.style.setProperty('--mood-fill', fill);
  element.style.setProperty('--mood-ink', ink);
}
