// Consistency check (Dave, 2026-12-01): "All the information in the entire product needs to tie in
// with one another and with the data that was generated and the data model."
//
// Runs before every build (npm run build, so every Vercel deploy) and on its own with:
//   npm run check
// It fails, and the deploy stops, when a rule below breaks. Add a rule here whenever a screen
// shows a number, a colour or a status that has to agree with another one.
//
// Part 1 reads the code: every usage bar takes its colour from usageVariant (src/lib/status-colors.ts).
// Part 2 runs the app's own data code (the same functions the screens call) and checks that every
// budget, person, chart and count agrees with the generated data in data/ and with each other.
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {budgets, leftCompany, openRequests, countByStatus, people, personSummaries, alertSentTo, type BudgetRow, type BudgetStatus} from '../src/lib/data';
import {coveredPeople, leftToSpend, refreshRow, resolve, viewPerson} from '../src/lib/engine';
import {daily, decemberForecastUsd, kpis, limitOverlay, topUsers} from '../src/lib/overview';
import {DEC_1, type ConsumptionSeries} from '../src/lib/overview';
import {budgetConsumption, budgetDecember, limitAdvice, personConsumption, personDecember} from '../src/lib/forecast';
import {percent, usd} from '../src/lib/format';
import {impactOf, limitSuggestion, recommend, RECOMMENDATION_MAX_WORDS} from '../src/lib/recommend';
import {usageCaption, usageVariant, USAGE_CAPTION_MAX, type UsageVariant} from '../src/lib/status-colors';
import {budgetSuggestions} from '../src/lib/suggestions';
import {bannerText, BANNER_MAX_WORDS} from '../src/components/overview/ToolSwitchBanner';
import {userRows} from '../src/components/people/UsersTab';
import {unusableLeft} from '../src/lib/explain';
import {liveGroups, membersOf, groupConsumed} from '../src/lib/data';

const failures: string[] = [];
const fail = (rule: string, detail: string) => failures.push(`${rule}: ${detail}`);
const near = (a: number, b: number, tolerance = 1) => Math.abs(a - b) <= tolerance;

// ---------- Part 1: the code ----------
const root = join(__dirname, '..');
function files(dir: string): string[] {
  return readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|jsx?)$/.test(f) ? [p] : [];
  });
}
for (const file of files(join(root, 'src'))) {
  const rel = relative(root, file);
  const text = readFileSync(file, 'utf8');
  // Rule 1: every usage bar is the shared UsageBar (Dave, 2026-12-03), which picks its colour only from its own percent
  // (usageLevel, from usageVariant). No other file draws Astryx's ProgressBar.
  if (!rel.endsWith('UsageBar.tsx') && /<ProgressBar\b/.test(text)) fail('Bar colour', `${rel}: draws a ProgressBar. Use the shared UsageBar`);
  if (rel.endsWith('UsageBar.tsx') && !/variant=\{isReplaced \? 'neutral' : variantOf\[usageLevel\(percent\)\]\}/.test(text)) fail('Bar colour', `${rel}: UsageBar picks its colour some other way than usageLevel(percent)`);
  // Rule 2: the 80% and 100% thresholds live only in status-colors.ts.
  if (!rel.endsWith('status-colors.ts')) {
    for (const m of text.matchAll(/[<>]=?\s*(80|100)\s*\?[^:\n]*['"](error|warning|success)['"]/g)) {
      fail('Bar colour', `${rel}: its own 80%/100% colour rule ("${m[0].trim()}"). Use usageVariant() or colorForPercent()`);
    }
  }
  // Rule 4: the words under a bar in a Pace Assistant card come from usageCaption (30 characters at most).
  if (/AssistantPanel\.tsx$/.test(rel)) {
    for (const m of text.matchAll(/<Consumed\b[\s\S]*?\/>/g)) {
      if (!/caption=\{usageCaption\(/.test(m[0])) fail('Bar caption', `${rel}: a bar's caption skips usageCaption()`);
    }
  }
  // Rule 5: every bar in a table cell is the shared UsageCell (Dave, 2026-12-07), and the only words under it
  // are "<N>% consumed". A table cell may not build its own bar from UsageBar, Consumed or ProgressBar.
  for (const m of text.matchAll(/renderCell\s*:[\s\S]*?(?=\n\s*\{\s*\n?\s*key:|\n\s*\];|$)/g)) {
    if (/<(UsageBar|Consumed|ProgressBar|BarRow)\b/.test(m[0])) fail('Table bar', `${rel}: a table cell builds its own bar. Use the shared UsageCell`);
  }
  if (rel.endsWith('UsageCell.tsx')) {
    if (!/export const usageCellText = \(percent: number\) => `\$\{percent\}% consumed`;/.test(text)) fail('Table bar', `${rel}: the words under a table bar must be "<N>% consumed"`);
    if ((text.match(/<Text\b/g) ?? []).length !== 1 || !/<Text[^>]*>\s*\{usageCellText\(percent\)\}\s*<\/Text>/.test(text)) fail('Table bar', `${rel}: a table bar shows text other than "<N>% consumed"`);
  }
  // Rule 3: every chip is Astryx's Token, sized and coloured only by the theme (Dave, 2026-12-01),
  // so a change to the chip in themes/pace/pace.theme.ts reaches every one. An icon goes through ChipIcon,
  // and a Badge only ever holds a count.
  for (const m of text.matchAll(/<Token\b[\s\S]*?\/>/g)) {
    if (/\b(xstyle|style|className)=/.test(m[0])) fail('Chip', `${rel}: a Token styles itself. Change the chip in the theme instead`);
    if (/\bicon=\{(?!CHIP)/.test(m[0].replace(/<ChipIcon\b[^>]*>?/g, 'CHIP'))) fail('Chip', `${rel}: a Token's icon skips ChipIcon`);
  }
  for (const m of text.matchAll(/<Badge\b[^>]*label=(["'][^"']*["']|\{[^}]*\})/g)) {
    if (/^["']/.test(m[1]) && !/^["']\d+["']$/.test(m[1])) fail('Chip', `${rel}: a Badge holds words (${m[1]}). Use a Token for a chip`);
  }
  // Rule 6: every info icon is Astryx's label info button (a field's labelTooltip, or CheckboxWithInfo), so it sits
  // 12 px after its label (globals.css), and its text fits two lines: 80 characters at most (Dave, 2026-12-07).
  if (/from '@astryxdesign\/core\/InfoTip'/.test(text)) fail('Info icon', `${rel}: uses InfoTip. Use a field's labelTooltip or CheckboxWithInfo`);
  for (const m of text.matchAll(/\b(?:labelTooltip|info)="([^"]*)"/g)) {
    if (m[1].length > 80) fail('Info icon', `${rel}: info text over 2 lines (${m[1].length} characters, 80 at most)`);
  }
  // Rule 5: one Tokenizer for the whole product (Dave, 2026-12-07). Screens use PickTokenizer from pickers.tsx.
  if (!/editor\/pickers\.tsx$/.test(rel) && /from '@astryxdesign\/core\/Tokenizer'/.test(text)) fail('Tokenizer', `${rel}: uses Astryx's Tokenizer directly. Use PickTokenizer`);
  if (/from '@astryxdesign\/core\/(Tag|Chip|Pill|Lozenge)'/.test(text)) fail('Chip', `${rel}: a chip that is not Astryx's Token`);
}

// ---------- Part 2: the data ----------

// A consumption chart's limit (Dave, 2026-12-01: "the limit adjusts to $5,000 on Dec 1?"). The limit in
// effect each month is the budget's own monthly limit: the line counts up from Nov 1, so on Dec 1 it may
// step up by exactly one month's limit and no more, and
// "passes the limit" means December alone went past December's limit.
function limitSteps(tag: string, s: ConsumptionSeries, monthly: number) {
  if (s.limitUsd !== monthly) fail('Chart limit', `${tag}: chart limit ${usd(s.limitUsd)}, the budget's limit is ${usd(monthly)}`);
  for (const r of s.rows) {
    const inMonth = r.day < DEC_1 ? r.limit : r.limit - s.novEnd;
    if (!near(inMonth, monthly, 0.5)) fail('Chart limit', `${tag}: on ${r.label} the line allows ${usd(inMonth)} for the month, the limit is ${usd(monthly)}`);
  }
  const over = monthly > 0 && Math.round(s.decemberUsd) > monthly;
  if (monthly > 0 && !!s.crossing !== over) fail('Chart limit', `${tag}: December forecast ${usd(s.decemberUsd)} vs limit ${usd(monthly)}, but the chart says it ${s.crossing ? 'passes' : 'stays under'}`);
  if (s.crossing && s.crossing.day < DEC_1) fail('Chart limit', `${tag}: December "passes the limit" on ${s.crossing.label}, before December`);
}
const bandOfStatus: Record<BudgetStatus, UsageVariant | null> = {
  'Within budget': 'success',
  'Near limit': 'warning',
  Exceeded: 'error',
  Blocked: 'error',
  'Applies to no one': null,
};

// Budgets: the number on the bar, the bar's colour and the status chip agree, and match a fresh recount.
for (const b of budgets) {
  const tag = `${b.name} (${b.id})`;
  const fresh = refreshRow(b, budgets);
  if (b.status !== 'Applies to no one') {
    if (fresh.consumedPercent !== b.consumedPercent) fail('Budget percent', `${tag}: data says ${b.consumedPercent}%, the app counts ${fresh.consumedPercent}%`);
    if (fresh.status !== b.status) fail('Budget status', `${tag}: data says ${b.status}, the app counts ${fresh.status}`);
  }
  const caption = usageCaption(b.status, b.consumedPercent, b.type === 'Per user' && b.people > 1);
  if (caption.length > USAGE_CAPTION_MAX) fail('Bar caption', `${tag}: "${caption}" is ${caption.length} characters, ${USAGE_CAPTION_MAX} at most`);
  const band = bandOfStatus[b.status];
  if (band && band !== usageVariant(b.consumedPercent)) fail('Budget colour', `${tag}: status ${b.status} but its bar at ${b.consumedPercent}% is ${usageVariant(b.consumedPercent)}`);
  if (b.status === 'Blocked' && b.action !== 'Block') fail('Budget status', `${tag}: Blocked, but its action is ${b.action}`);
  if (b.status === 'Exceeded' && b.action !== 'Monitor') fail('Budget status', `${tag}: Exceeded, but its action is ${b.action}`);
  if (b.type === 'Shared pool') {
    const last = b.daily[b.daily.length - 1];
    if (last !== undefined && !near(last, b.consumedUsd, 5)) fail('Budget chart', `${tag}: its chart ends at $${last}, its total is $${b.consumedUsd}`);
    if (percent(b.consumedUsd, b.limitUsd) !== b.consumedPercent) fail('Budget percent', `${tag}: $${b.consumedUsd} of $${b.limitUsd} is not ${b.consumedPercent}%`);
  } else if (b.people > 0) {
    const own = coveredPeople(b).filter(id => resolve(id, budgets).budget?.id === b.id);
    if (own.length !== b.people) fail('Budget people', `${tag}: shows ${b.people} people, applies to ${own.length}`);
  }
  // The side panel's chart and Pace Assistant's forecast give the same December.
  const series = budgetConsumption(b);
  const assistant = budgetDecember(b);
  if (!near(series.decemberUsd, assistant.forecastUsd, 2)) fail('Forecast', `${tag}: chart forecasts $${Math.round(series.decemberUsd)}, Pace Assistant $${assistant.forecastUsd}`);
  limitSteps(tag, series, b.type === 'Shared pool' ? b.limitUsd : b.allowanceUsd);
}

// People: the side panel, the Budgets search, the Overview and the generated data agree.
const alertBand = 80;
for (const [id, s] of personSummaries) {
  if (s.status === 'Deactivated' || people.get(id)?.status === 'deactivated') continue;
  const tag = `${people.get(id)?.name ?? id} (${id})`;
  const v = viewPerson(id, budgets);
  if (!v.budget) {
    fail('Person budget', `${tag}: no effective budget`);
    continue;
  }
  if (v.budget.id !== s.effective_budget) fail('Person budget', `${tag}: data says ${s.effective_budget}, the app resolves ${v.budget.id}`);
  if (v.consumedPercent !== s.consumed_percent) fail('Person percent', `${tag}: data says ${s.consumed_percent}%, the app shows ${v.consumedPercent}%`);
  const personCaption = usageCaption(v.status, v.consumedPercent);
  if (personCaption.length > USAGE_CAPTION_MAX) fail('Bar caption', `${tag}: "${personCaption}" is ${personCaption.length} characters, ${USAGE_CAPTION_MAX} at most`);
  if (v.status !== s.status) fail('Person status', `${tag}: data says ${s.status}, the app shows ${v.status}`);
  // A person's own bar is coloured by their own limit. "Blocked" by a shared pool is told in words.
  if (v.status === 'Blocked') {
    for (const b of v.blocking) {
      const p = b.type === 'Shared pool' ? b.consumedPercent : v.consumedPercent;
      if (p < 100) fail('Person blocked', `${tag}: blocked by ${b.name}, which is only at ${p}%`);
    }
  } else if (bandOfStatus[v.status] !== usageVariant(v.consumedPercent)) {
    fail('Person colour', `${tag}: status ${v.status} but own bar at ${v.consumedPercent}% is ${usageVariant(v.consumedPercent)}`);
  }
  // "Near limit" means an alert really went out (Dave, 2026-12-01).
  if (v.status === 'Near limit' && !alertSentTo(id, v.budget.id)) fail('Alert', `${tag}: Near limit, but no alert was sent for ${v.budget.name}`);
  if (v.consumedPercent >= alertBand && v.budget.alerts.some(a => a.at_percent <= v.consumedPercent) && !alertSentTo(id, v.budget.id)) {
    fail('Alert', `${tag}: at ${v.consumedPercent}% of ${v.budget.name}, past its alert, but no alert was sent`);
  }
  const days = s.daily_cumulative_usd ?? [];
  if (days.length && !near(days[days.length - 1], s.consumed_usd, 1)) fail('Person chart', `${tag}: chart ends at $${days[days.length - 1]}, total is $${s.consumed_usd}`);
  const chart = personConsumption(id, budgets);
  if (!near(chart.decemberUsd, personDecember(id, budgets).forecastUsd, 2)) fail('Forecast', `${tag}: chart and Pace Assistant forecast differ`);
  limitSteps(tag, chart, v.budget.limitUsd);
}

// Users & groups (Dave, 2026-12-06): every Users row says what the person's side panel and the data say.
const rows = userRows(budgets);
const activePeople = [...personSummaries.values()].filter(s => s.status !== 'Deactivated' && people.get(s.person)?.status !== 'deactivated');
if (rows.length !== activePeople.length) fail('Users', `the table has ${rows.length} people, the data ${activePeople.length} active`);
for (const r of rows) {
  const s = personSummaries.get(r.id);
  if (!s) continue;
  if (r.limitUsd !== s.effective_limit_usd) fail('Users', `${r.name}: limit $${r.limitUsd}, data $${s.effective_limit_usd}`);
  if (r.percent !== s.consumed_percent) fail('Users', `${r.name}: ${r.percent}%, data ${s.consumed_percent}%`);
  if (r.status !== s.status) fail('Users', `${r.name}: ${r.status}, data ${s.status}`);
  if (!near(r.thisMonth, s.consumed_usd, 0.01)) fail('Users', `${r.name}: this month $${r.thisMonth}, data $${s.consumed_usd}`);
  if (!near(r.lastMonth, s.consumed_last_month_usd, 0.01)) fail('Users', `${r.name}: last month $${r.lastMonth}, data $${s.consumed_last_month_usd}`);
}
// Left to spend (Dave, 2026-12-08): what the person panel leads with. A blocked person has $0, and it is never more
// than what is left on the per-user limit. Pace Assistant's "unusable" sentence shows only when a shared pool
// (not the per-user limit) blocks the person.
for (const r of rows) {
  const v = viewPerson(r.id, budgets);
  if (!v.budget) continue;
  const spend = leftToSpend(v);
  // Users row Budget column (Dave, 2026-12-08): the per-user limit, unless only shared pools block the person;
  // then a blocking pool, at 100% or more, so a Blocked row never shows a bar under 100%.
  const poolBlocks = v.status === 'Blocked' && !v.blocking.some(x => x.id === v.budget!.id);
  if (r.shown.isPool !== poolBlocks) fail('Users', `${r.name}: Budget column shows ${r.shown.from}, but blocked only by a pool is ${poolBlocks}`);
  if (r.status === 'Blocked' && r.shown.percent < 100) fail('Users', `${r.name}: Blocked, but the bar shows ${r.shown.percent}%`);
  if (!r.shown.isPool && (r.shown.usd !== r.limitUsd || r.shown.percent !== r.percent)) fail('Users', `${r.name}: Budget column differs from the per-user limit`);
  if (v.status === 'Blocked' && spend.usd !== 0) fail('Left to spend', `${r.name}: blocked but $${spend.usd} left to spend`);
  if (spend.usd > Math.max(v.budget.limitUsd - v.consumedUsd, 0)) fail('Left to spend', `${r.name}: more than the per-user limit leaves`);
  const stuck = unusableLeft(r.id, v, v.budget);
  const poolOnly = v.status === 'Blocked' && !v.blocking.some(b => b.id === v.budget!.id) && v.consumedUsd < v.budget.limitUsd;
  if (!!stuck !== poolOnly) fail('Left to spend', `${r.name}: unusable-money sentence ${stuck ? 'shown' : 'missing'}, blocked only by a shared pool: ${poolOnly}`);
}
// Groups: a group's pool counts the same members as the Groups table, and Everyone's month is the company's month.
for (const g of liveGroups) {
  const members = membersOf(g.id).length;
  const pool = budgets.find(b => b.type === 'Shared pool' && b.groupIds.includes(g.id));
  if (pool && pool.people !== members) fail('Groups', `${g.name}: ${members} members, its pool ${pool.name} applies to ${pool.people}`);
}
if (!near(groupConsumed('g_everyone', '2026-11'), kpis.consumed_this_month_usd, 2)) fail('Groups', `Everyone this month is $${groupConsumed('g_everyone', '2026-11')}, Consumed this month is $${kpis.consumed_this_month_usd}`);

// Requests: the menu badge, the Overview card and Needs review all count the same open requests (openRequests minus decided).
for (const f of ['src/components/Shell.tsx', 'src/app/requests/page.tsx']) {
  if (!/openRequests\.filter\(r => !(ui\.)?decided\.includes\(r\.id\)\)/.test(readFileSync(join(root, f), 'utf8'))) fail('Requests', `${f}: counts waiting requests some other way than openRequests minus decided`);
}

// Overview: the totals, the chart and the Budgets page counts agree.
const lastDay = daily[daily.length - 1];
if (!near(lastDay.cumulative, kpis.consumed_this_month_usd, 2)) fail('Overview', `chart ends at $${lastDay.cumulative}, Consumed this month is $${kpis.consumed_this_month_usd}`);
const everyone = budgets.find(b => b.id === 'b_everyone_shared');
if (everyone && !near(everyone.consumedUsd, kpis.consumed_this_month_usd, 2)) fail('Overview', `Everyone · Shared pool is $${everyone.consumedUsd}, Consumed this month is $${kpis.consumed_this_month_usd}`);
if (everyone) {
  const company = limitOverlay(everyone.limitUsd);
  if (company.rows.filter(r => r.cumulative !== undefined).length !== daily.length) fail('Overview', 'the chart does not show every day of November');
  // Pace Assistant's "What will we consume in December?" card and the Overview give the same December.
  const chat = budgetDecember(everyone);
  if (!near(chat.forecastUsd, decemberForecastUsd, 2)) fail('Forecast', `Overview forecasts $${Math.round(decemberForecastUsd)} for December, Pace Assistant $${chat.forecastUsd}`);
}
const byStatus = (kpis as unknown as {budgets_by_status: Record<string, number>}).budgets_by_status;
for (const st of ['Blocked', 'Exceeded', 'Near limit', 'Within budget'] as BudgetStatus[]) {
  if (byStatus[st] !== countByStatus(budgets, st)) fail('Counts', `${st}: data says ${byStatus[st]}, the Budgets page counts ${countByStatus(budgets, st)}`);
}
for (const u of topUsers(budgets, 8)) {
  const v = viewPerson(u.id, budgets);
  if (percent(u.consumedUsd, u.limitUsd) !== v.consumedPercent) fail('Top users', `${u.name}: Overview shows ${percent(u.consumedUsd, u.limitUsd)}%, the side panel ${v.consumedPercent}%`);
}

// Agent suggestions on Needs review (Dave, 2026-12-01): every waiting request has one, it is 10 words
// at most, and any percent or forecast it quotes matches what the person or budget shows elsewhere.
for (const r of openRequests) {
  const rec = recommend(r, budgets);
  const words = rec.text.split(/\s+/).filter(w => /[A-Za-z0-9$]/.test(w)).length;
  if (words > RECOMMENDATION_MAX_WORDS) fail('Agent suggestion', `${r.id}: "${rec.text}" has ${words} words (10 at most)`);
  const pct = rec.text.match(/(\d+)%/);
  if (pct) {
    const who = r.type === 'transfer' && r.to ? r.to : r.requester;
    const s = personSummaries.get(who);
    if (s?.effective_limit_usd && Number(pct[1]) !== percent(s.consumed_usd, s.effective_limit_usd)) {
      fail('Agent suggestion', `${r.id}: says ${pct[1]}%, the person shows ${percent(s.consumed_usd, s.effective_limit_usd)}%`);
    }
  }
  const b = r.type === 'raise_budget' ? budgets.find(x => x.id === (r as {budget?: string}).budget) : undefined;
  if (b && !rec.text.includes(usd(budgetDecember(b).forecastUsd))) {
    fail('Agent suggestion', `${r.id}: does not quote ${b.name}'s December forecast of ${usd(budgetDecember(b).forecastUsd)}`);
  }
}

// Needs review chips (Dave, 2026-12-01): the impact chip says blocked only when the budget or person
// really is blocked elsewhere, with the same head count, and the agent's pick matches its suggestion.
for (const r of openRequests) {
  const i = impactOf(r, budgets);
  const raw = r as typeof r & {budget?: string | null; to?: string | null};
  const b = budgets.find(x => x.id === raw.budget);
  const s = personSummaries.get(r.type === 'transfer' && raw.to ? raw.to : r.requester);
  const blocked = b ? b.status === 'Blocked' : s?.status === 'Blocked';
  if (i.label.includes('blocked') && !i.label.startsWith('No one') !== blocked) {
    fail('Needs review', `${r.id}: impact says "${i.label}", the ${b ? 'budget' : 'person'} is ${b?.status ?? s?.status}`);
  }
  if (b?.status === 'Blocked' && i.label !== `${b.people} people blocked`) {
    fail('Needs review', `${r.id}: impact says "${i.label}", ${b.name} blocks ${b.people} people`);
  }
  const rec = recommend(r, budgets);
  if ((rec.decision === 'decline') !== (rec.pick === 'Decline')) fail('Needs review', `${r.id}: pick "${rec.pick}" disagrees with "${rec.text}"`);
}

// Cheat sheet glossary (Dave, 2026-12-01): each term is one or two words, its line 10 words at most.
{
  const sheet = readFileSync(join(root, 'src/components/budgets/CheatSheet.tsx'), 'utf8');
  for (const m of sheet.matchAll(/term: '([^']+)', text: (['"])(.+?)\2\}/g)) {
    const words = m[3].split(/\s+/).filter(Boolean).length;
    if (words > 10) fail('Cheat sheet', `"${m[1]}" has ${words} words of supporting text, 10 at most`);
    if (m[1].split(' ').filter(w => w !== 'or').length > 2) fail('Cheat sheet', `"${m[1]}" is longer than two words`);
  }
}

// Suggested budgets on New budget (Dave, 2026-12-01): a mix of a group, a person and an agent, each read from
// data/, none of them already budgeted, and the amount on the card is the amount the form opens with.
{
  const list = budgetSuggestions(budgets);
  const kinds = new Set(list.map(x => x.target.kind));
  for (const k of ['group', 'person', 'agent']) if (!kinds.has(k as 'group')) fail('Suggestions', `no ${k} card: the data has no new ${k} without a budget`);
  for (const x of list) {
    if (!(x.limit > 0)) fail('Suggestions', `${x.name}: suggests ${usd(x.limit)}`);
    if (!x.why.startsWith('Suggested because ')) fail('Suggestions', `${x.name}: reason "${x.why}" does not start with "Suggested because"`);
    if (x.why.length > 65) fail('Suggestions', `${x.name}: reason is ${x.why.length} characters, 65 at most`);
    const taken = budgets.some(b => (x.target.kind === 'group' && b.source === 'group' && b.groupIds.includes(x.target.id))
      || (x.target.kind === 'person' && b.source === 'override' && b.personIds.includes(x.target.id))
      || (x.target.kind === 'agent' && b.agentIds?.includes(x.target.id)));
    if (taken) fail('Suggestions', `${x.name} already has a budget, so it should not be suggested`);
  }
}

// Side panel suggestion (Dave, 2026-12-01): it quotes the same December forecast as Pace Assistant,
// suggests the same limit as the assistant's "limit" view, and its button is three words at most.
for (const b of budgets) {
  const tip = limitSuggestion(b, budgets);
  if (!tip) continue;
  const f = budgetDecember(b).forecastUsd;
  if (!tip.text.includes(usd(f))) fail('Panel suggestion', `${b.name}: "${tip.text}" does not quote the December forecast ${usd(f)}`);
  if (tip.suggestedUsd !== limitAdvice(b, budgets).suggestedUsd) fail('Panel suggestion', `${b.name}: suggests ${usd(tip.suggestedUsd)}, the assistant suggests ${usd(limitAdvice(b, budgets).suggestedUsd)}`);
  if (tip.action.split(' ').length > 3) fail('Panel suggestion', `${b.name}: button "${tip.action}" is over three words`);
}

// ---------- Report ----------
// Suggested actions: "N people left, but still hold $X of limits" agrees with people.json and adds up.
{
  const gone = [...people.values()].filter(p => p.status === 'deactivated').map(p => p.id).sort();
  const listed = leftCompany.people.map(x => x.person).sort();
  if (JSON.stringify(gone) !== JSON.stringify(listed)) fail('Left the company', `people.json has ${gone.length}, the suggestion lists ${listed.length}`);
  const sum = leftCompany.people.reduce((a, x) => a + x.limit_usd, 0);
  if (Math.abs(sum - leftCompany.limits_usd) > 0.01) fail('Left the company', `limits add up to ${sum}, not ${leftCompany.limits_usd}`);
}

// Overview banner: "Claude Code switched N people to Opus. Each request costs X% more, which would pass the limit on D."
{
  const ts = kpis.tool_default_switch;
  const org = JSON.parse(readFileSync(join(root, 'data/org.json'), 'utf8')) as {models: {id: string; price_per_million: {input: number}}[]};
  const price = (id: string) => org.models.find(m => m.id === id)?.price_per_million.input ?? 0;
  const pct = Math.floor(100 * (price(ts.to_model) / price(ts.from_model) - 1));
  if (pct !== ts.cost_per_request_change_percent) fail('Opus banner', `prices say +${pct}% a request, the banner says +${ts.cost_per_request_change_percent}%`);
  const moved = new Set<string>();
  for (const f of readdirSync(join(root, 'data')).filter(f => f.startsWith('usage_daily_'))) {
    const rows = JSON.parse(readFileSync(join(root, 'data', f), 'utf8')) as {records?: unknown[]} | unknown[];
    for (const r of (Array.isArray(rows) ? rows : rows.records ?? []) as {date: string; owner: string; source: string; model: string; cost_usd: number}[])
      if (r.source === ts.source && r.model === ts.to_model && r.date >= ts.since && r.cost_usd > 0 && r.owner.startsWith('p_')) moved.add(r.owner);
  }
  if (moved.size !== ts.people) fail('Opus banner', `the usage shows ${moved.size} people on ${ts.to_model} in Claude Code, the banner says ${ts.people}`);
  const words = bannerText(limitOverlay(40000).crossing?.label ?? null, 40000).split(/\s+/).length;
  if (words > BANNER_MAX_WORDS) fail('Opus banner', `supporting text is ${words} words, ${BANNER_MAX_WORDS} at most`);
  if (!limitOverlay(40000).crossing) fail('Opus banner', 'the banner says December passes the limit, the forecast says it stays under');
}

// Group counts shown in page subtitles use live groups only, matching the Groups tab.
for (const f of ['src/app/page.tsx', 'src/app/budgets/empty/page.tsx']) {
  const src = readFileSync(join(root, f), 'utf8');
  if (/groups\.size\} groups/.test(src)) fail('Group count', `${f}: group count must use liveGroups.length, like the Groups tab`);
}

if (failures.length) {
  console.error(`Consistency check failed: ${failures.length} problem${failures.length === 1 ? '' : 's'}\n`);
  for (const f of failures.slice(0, 60)) console.error(`  ✗ ${f}`);
  if (failures.length > 60) console.error(`  … and ${failures.length - 60} more`);
  process.exit(1);
}
console.log(`Consistency check passed: ${budgets.length} budgets, ${personSummaries.size} people, every bar and count agrees.`);

