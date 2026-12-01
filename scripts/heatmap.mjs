// Builds a dark contribution heatmap SVG for the last year from a public contributions API.
// Output: dist/contribution-heatmap.svg. Run daily by the snake workflow.
import { writeFileSync, mkdirSync } from 'node:fs';

const user = process.env.GH_USER || 'KhodorRifaii';
const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${user}?y=last`);
if (!res.ok) throw new Error(`contributions API returned ${res.status}`);
const data = await res.json();
const days = data.contributions; // [{date, count, level}]

const CELL = 11, GAP = 3, STEP = CELL + GAP, PAD_L = 36, PAD_T = 24;
const colors = ['#161b22', '#1e3a8a', '#1d4ed8', '#3b82f6', '#93c5fd']; // dark grey to blue, matches the snake
const weeks = [];
for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
const width = PAD_L + weeks.length * STEP + 20;
const height = PAD_T + 7 * STEP + 40;

let rects = '';
weeks.forEach((w, x) => w.forEach((d, y) => {
  const level = Math.min(d.level ?? 0, 4);
  rects += `<rect x="${PAD_L + x * STEP}" y="${PAD_T + y * STEP}" width="${CELL}" height="${CELL}" rx="2" fill="${colors[level]}"><title>${d.date}: ${d.count}</title></rect>`;
}));
const total = days.reduce((a, d) => a + d.count, 0);
const months = [];
weeks.forEach((w, x) => { const m = new Date(w[0].date).toLocaleString('en', { month: 'short' }); if (m !== months.at(-1)?.m && (months.length === 0 || x - months.at(-1).x >= 3)) months.push({ m, x }); });
const monthLabels = months.map(({ m, x }) => `<text x="${PAD_L + x * STEP}" y="14" fill="#8b949e" font-size="10" font-family="Arial, sans-serif">${m}</text>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${total} contributions in the last year"><rect width="100%" height="100%" rx="10" fill="#0d1117"/>${monthLabels}${rects}<text x="${PAD_L}" y="${height - 10}" fill="#8b949e" font-size="11" font-family="Arial, sans-serif">${total} contributions in the last year</text></svg>\n`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/contribution-heatmap.svg', svg);
console.log('written', total, 'contributions,', weeks.length, 'weeks');
