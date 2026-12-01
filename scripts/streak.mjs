// Builds a dark streak card (current and longest streak, and the last-year total) from the
// GitHub GraphQL contribution calendar. Output: dist/streak.svg. Needs GH_TOKEN (or GITHUB_TOKEN).
import { writeFileSync, mkdirSync } from 'node:fs';

const user = process.env.GH_USER || 'KhodorRifaii';
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!token) throw new Error('GH_TOKEN or GITHUB_TOKEN is required');

const DAY = 24 * 3600 * 1000;
const query = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
const fetchYear = async (from, to) => {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: user, from: from.toISOString(), to: to.toISOString() } }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount }));
};
// The API allows one year per query, so fetch two windows and join them in date order.
const now = new Date();
const older = await fetchYear(new Date(now.getTime() - 2 * 365 * DAY), new Date(now.getTime() - 365 * DAY));
const recent = await fetchYear(new Date(now.getTime() - 365 * DAY), now);
const seen = new Set();
const days = [...older, ...recent].filter((d) => (seen.has(d.date) ? false : seen.add(d.date))).sort((a, b) => (a.date < b.date ? -1 : 1));
const to = now;

// Longest streak: longest run of days with at least one contribution.
let longest = 0, run = 0, longestEnd = null;
for (const d of days) {
  if (d.count > 0) { run++; if (run > longest) { longest = run; longestEnd = d.date; } }
  else run = 0;
}
// Current streak: run ending today, or yesterday if today has no contribution yet.
let current = 0;
let i = days.length - 1;
if (days[i] && days[i].count === 0) i--;
for (; i >= 0 && days[i].count > 0; i--) current++;

const yearDays = days.filter((d) => d.date >= new Date(to.getTime() - 365 * 24 * 3600 * 1000).toISOString().slice(0, 10));
const yearTotal = yearDays.reduce((a, d) => a + d.count, 0);

const card = (x, label, value, sub) => `
  <g transform="translate(${x},0)">
    <text x="0" y="58" fill="#8b949e" font-size="14" font-family="Arial, sans-serif">${label}</text>
    <text x="0" y="112" fill="#3b82f6" font-size="44" font-weight="700" font-family="Arial, sans-serif">${value}</text>
    <text x="0" y="142" fill="#8b949e" font-size="13" font-family="Arial, sans-serif">${sub}</text>
  </g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="170" viewBox="0 0 720 170" role="img" aria-label="Current streak ${current} days, longest streak ${longest} days">
  <rect width="100%" height="100%" rx="12" fill="#0d1117"/>
  ${card(60, 'Current streak', current + ' days', current > 0 ? 'keep it going' : 'start a new one today')}
  ${card(400, 'Longest streak', longest + ' days', longestEnd ? 'ended ' + longestEnd : '')}
</svg>
`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/streak.svg', svg);
console.log(JSON.stringify({ current, longest, longestEnd, yearTotal }));
