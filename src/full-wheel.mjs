import { moodColors, palettePaper } from './palette.mjs';
import { families } from './wheel.mjs';

const tau = 2 * Math.PI;
const radii = [0, 128, 263, 405];
const ringTints = [32, 16, 0];

export function slices(nodes, start = -Math.PI / 2, end = start + tau, weight = () => 1) {
  const total = nodes.reduce((sum, node) => sum + weight(node), 0);
  let offset = 0;
  return nodes.map((node, index) => {
    const from = start + (end - start) * offset / total;
    offset += weight(node);
    return { node, start: from, end: index === nodes.length - 1 ? end : start + (end - start) * offset / total };
  });
}

function point(radius, angle) {
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

export function wedge(inner, outer, start, end) {
  const span = end - start;
  if (span >= tau - 1e-8) {
    const circle = (radius, sweep) =>
      `M ${radius} 0 A ${radius} ${radius} 0 1 ${sweep} ${-radius} 0 A ${radius} ${radius} 0 1 ${sweep} ${radius} 0 Z`;
    return inner ? `${circle(outer, 1)} ${circle(inner, 0)}` : circle(outer, 1);
  }
  const large = Number(span > Math.PI);
  const arc = (radius, angle, sweep) =>
    `A ${radius} ${radius} 0 ${large} ${sweep} ${point(radius, angle).join(' ')}`;
  const outside = `M ${point(outer, start).join(' ')} ${arc(outer, end, 1)}`;
  return inner
    ? `${outside} L ${point(inner, end).join(' ')} ${arc(inner, start, 0)} Z`
    : `${outside} L 0 0 Z`;
}

function svgElement(tag, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

export function renderFullWheel(wheel, locale) {
  const paths = document.createDocumentFragment();
  const labels = document.createDocumentFragment();

  function draw(nodes, depth, from, to, familyColors) {
    const [inner, outer] = [radii[depth], radii[depth + 1]];
    const weight = depth === 0 ? (node) => node.children.length : undefined;
    for (const { node, start, end } of slices(nodes, from, to, weight)) {
      const colors = familyColors ?? moodColors(node.id);
      const { fill, ink } = colors;
      const angle = (start + end) / 2;
      const [x, y] = point(depth === 0 ? outer * .66 : (inner + outer) / 2, angle);
      const rotation = angle * 180 / Math.PI + (x < 0 ? 180 : 0);
      const name = locale.feelings[node.id][0];
      const tint = ringTints[depth];
      const ringFill = tint ? `color-mix(in srgb, ${fill}, rgb(${palettePaper.join(', ')}) ${tint}%)` : fill;
      paths.append(svgElement('path', {
        d: wedge(inner, outer, start, end),
        style: `--mood-fill: ${ringFill}`,
        stroke: `color-mix(in srgb, ${ink}, ${fill} 65%)`,
      }));
      const text = svgElement('text', {
        x, y, fill: ink,
        transform: `rotate(${rotation} ${x} ${y})`,
      });
      text.textContent = name;
      labels.append(text);
      if (node.children.length) draw(node.children, depth + 1, start, end, colors);
    }
  }

  draw(families, 0);
  wheel.setAttribute('aria-label', locale.ui.imageAlt);
  wheel.replaceChildren(paths, labels);
}
