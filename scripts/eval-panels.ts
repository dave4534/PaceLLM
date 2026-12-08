// Run with tsx (npm run eval:panels). It uses the Playwright installed on the machine, so tsconfig leaves it out of the app's type check.
// Side panel evaluation (Dave, 2026-12-01): opens every side panel in a real browser and checks that it
// looks right, works, makes sense and agrees with the data. Writes a report with a picture of each panel.
//
//   npm run dev                      (in one terminal)
//   npm run eval:panels              (in another; or: npm run eval:panels -- http://localhost:3000)
//   open eval-report/index.html      (every panel, its problems and its screenshot)
//
// It opens panels through window.__paceUi (src/lib/ui.tsx), the same calls a click makes, and reads the
// expected numbers from the app's own data code, so a panel that disagrees with the data fails.
// Add a rule here whenever a side panel gets a new part. Data-only rules live in check-consistency.ts.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, type Page} from 'playwright';
import {alertSentTo, budgets, people, personName, personSummaries, type BudgetRow} from '../src/lib/data';
import {leftToSpend, viewPerson} from '../src/lib/engine';
import {limitSource, unusableLeft} from '../src/lib/explain';
import {topUsers} from '../src/lib/overview';
import {percent, usd} from '../src/lib/format';
import {limitSuggestion} from '../src/lib/recommend';
import {budgetConsumption, personConsumption} from '../src/lib/forecast';
import type {ConsumptionSeries} from '../src/lib/overview';

const base = process.argv[2] ?? 'http://localhost:3000';
const out = join(__dirname, '..', 'eval-report');
mkdirSync(join(out, 'shots'), {recursive: true});

type Result = {id: string; kind: 'budget' | 'person'; title: string; problems: string[]; shots: string[]};
const results: Result[] = [];

// Which panels: every budget, every named person in the story, and a few people of each status.
// Plus people Dave reported on (Bianca Dahl has her own override).
const named = [...[...personSummaries.keys()].filter(id => /^p_[a-z]+$/.test(id)), 'p_0627'];
const sample = (['Blocked', 'Exceeded', 'Near limit', 'Within budget', 'Deactivated'] as const).flatMap(st =>
  [...personSummaries.values()].filter(p => p.status === st && !named.includes(p.person)).slice(0, 3).map(p => p.person),
);
const only = process.env.ONLY?.split(',');
const personIds = [...new Set([...named, ...sample])].filter(id => !only || only.includes(id));

const widths = [1512, 1280]; // a laptop with Pace Assistant open, and a smaller one

// ---- checks that apply to every panel ----
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const panel = document.querySelector('.pace-side-panel');
    if (!panel) return ['the panel did not open'];
    const box = panel.getBoundingClientRect();
    for (const el of panel.querySelectorAll<HTMLElement>('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
      if (r.right > box.right + 1 && el.children.length === 0 && el.textContent?.trim()) {
        problems.push(`"${el.textContent.trim().slice(0, 40)}" runs past the panel's right edge`);
      }
    }
    for (const b of panel.querySelectorAll<HTMLElement>('button')) {
      if (b.scrollWidth > b.clientWidth + 1 && b.textContent?.trim()) problems.push(`button "${b.textContent.trim()}" is cut off`);
    }
    const footer = panel.textContent ?? '';
    if (/Copy link/.test(footer)) problems.push('has a Copy link button (removed, Dave 2026-12-01)');
    if (/See what .* sees/.test(footer)) problems.push('has a "See what … sees" button (removed, Dave 2026-12-01)');
    const buttons = [...panel.querySelectorAll('button')].map(b => b.textContent?.trim());
    if (buttons.includes('Delete budget')) problems.push('has a Delete budget button (removed, Dave 2026-12-01)');
    if (buttons.includes('Duplicate')) problems.push('has a Duplicate button (removed, Dave 2026-12-01)');
    if (buttons.includes('Add override')) problems.push('has an Add override button (removed, Dave 2026-12-01)');
    // No two words in the chart sit on top of each other (Dave, 2026-12-01: "+$30 for Dec" over "Budgets reset").
    const words = [...panel.querySelectorAll<SVGTextElement>('svg.recharts-surface text')]
      .filter(t => t.textContent?.trim())
      .map(t => ({text: t.textContent!.trim(), box: t.getBoundingClientRect()}));
    for (let i = 0; i < words.length; i++) {
      for (let j = i + 1; j < words.length; j++) {
        const a = words[i].box;
        const z = words[j].box;
        if (a.left < z.right - 2 && z.left < a.right - 2 && a.top < z.bottom - 2 && z.top < a.bottom - 2) {
          problems.push(`chart text "${words[i].text}" overlaps "${words[j].text}"`);
        }
      }
    }
    // The left menu is dimmed too (Dave, 2026-12-01).
    const nav = document.querySelector('.astryx-side-nav')?.getBoundingClientRect();
    const dim = document.querySelector('.astryx-side-nav .pace-nav-scrim')?.getBoundingClientRect();
    if (nav && (!dim || dim.width < nav.width - 1 || dim.height < nav.height - 1)) problems.push('the left menu is not dimmed');
    // The panel sits on the lightest gray and every section is a bordered card with the same heading (Dave, 2026-12-01).
    if (getComputedStyle(panel).backgroundColor !== 'rgb(241, 241, 241)') problems.push(`panel background is ${getComputedStyle(panel).backgroundColor}, not the lightest gray`);
    for (const part of ['header', 'footer']) {
      const el = panel.querySelector(`.astryx-layout-${part}`);
      if (el && getComputedStyle(el).backgroundColor !== 'rgb(255, 255, 255)') problems.push(`panel ${part} is not white`);
    }
    for (const h of panel.querySelectorAll('h2')) {
      const card = h.closest('.astryx-card');
      if (!card || getComputedStyle(card).borderTopStyle !== 'solid') problems.push(`section "${h.textContent?.trim()}" is not in a bordered card`);
    }
    if (!panel.querySelector('h1')?.textContent?.trim()) problems.push('no title');
    if (!panel.querySelector('button[aria-label="Close"]')) problems.push('no close button');
    if (!panel.querySelector('svg.recharts-surface') && !/has left the company/.test(panel.textContent ?? '')) problems.push('no consumption chart');
    return [...new Set(problems)].slice(0, 8);
  });
}

const header = (page: Page) =>
  page.evaluate(() => {
    const h1 = document.querySelector('.pace-side-panel h1');
    return {title: h1?.textContent?.trim() ?? '', subtitle: h1?.nextElementSibling?.textContent?.trim() ?? ''};
  });
const panelText = (page: Page) => page.evaluate(() => (document.querySelector('.pace-side-panel') as HTMLElement | null)?.innerText ?? '');

// ---- person panels ----
async function personProblems(page: Page, id: string): Promise<string[]> {
  const problems: string[] = [];
  const p = people.get(id);
  const s = personSummaries.get(id);
  const {title, subtitle} = await header(page);
  if (title !== personName(id)) problems.push(`title is "${title}", expected "${personName(id)}"`);
  if (p?.title && subtitle !== p.title) problems.push(`subtitle is "${subtitle}", expected the job title "${p.title}"`);
  if (s?.status === 'Deactivated' || p?.status === 'deactivated') return problems;
  const v = viewPerson(id, budgets);
  const text = await panelText(page);
  if (!v.budget) return [...problems, 'no effective budget'];
  if (!text.includes(`${usd(v.consumedUsd)} of ${usd(v.budget.limitUsd)} consumed`)) problems.push(`effective budget doesn't say ${usd(v.consumedUsd)} of ${usd(v.budget.limitUsd)}`);
  // The banner says what the data says, in words that make sense on this person's own panel.
  const blocked = text.match(/Blocked by [^\n]*/)?.[0];
  if (v.status === 'Blocked') {
    if (!blocked) problems.push('blocked, but no Blocked banner');
    else {
      if (blocked.includes(personName(id))) problems.push(`banner names the person themself: "${blocked}"`);
      if (!/Access resumes in \d+ days?/.test(blocked)) problems.push(`banner should say "Access resumes in N days": "${blocked}"`);
    }
  } else if (blocked) problems.push(`not blocked, but the banner says "${blocked}"`);
  const nearSent = v.status === 'Near limit' && alertSentTo(id, v.budget.id);
  if (nearSent && !/Near the limit/.test(text)) problems.push('near the limit with an alert sent, but no banner');
  if (!nearSent && /Near the limit/.test(text)) problems.push('says "Near the limit" without an alert sent');
  // Per-user limit table (Dave, 2026-12-08): no Priority numbers. The applying limit is the first row, the rest follow
  // in level order, each with a level chip in the strip's words, and every replaced row's bar is muted gray.
  const rows = await page.evaluate(() => {
    const table = document.querySelector('.pace-side-panel table');
    const head = [...(table?.querySelectorAll('thead th') ?? [])].map(th => th.textContent?.trim() ?? '');
    const body = [...(table?.querySelectorAll('tbody tr') ?? [])].map(tr => ({
      text: tr.textContent ?? '',
      bar: tr.querySelector('.astryx-progress-bar')?.getAttribute('data-variant') ?? '',
    }));
    return {head, body};
  });
  if (rows.head.includes('Priority')) problems.push('the per-user limit table still has a Priority column');
  const order = [v.budget, ...v.replaced];
  if (rows.body.length !== order.length) problems.push(`per-user limit table has ${rows.body.length} rows, expected ${order.length}`);
  rows.body.forEach((r, i) => {
    const b = order[i];
    if (!b) return;
    if (!r.text.includes(b.name)) problems.push(`row ${i + 1} should be ${b.name}`);
    const level = b.source === 'override' ? 'Override' : b.source === 'default' ? 'Org default' : b.hardCap ? 'Hard cap' : 'Group';
    if (!r.text.includes(level)) problems.push(`row ${b.name} has no "${level}" chip or name`);
    if (i > 0 && r.bar !== 'neutral') problems.push(`replaced row ${b.name} has a usage-coloured bar, not a muted one`);
    if (i === 0 && r.bar === 'neutral') problems.push(`the applying row ${b.name} has a muted bar`);
  });
  if (/No override|No hard cap|No group limit|No org default/.test(text)) problems.push('shows an empty priority row');
  // Where the amount comes from, and no "$X left" while a shared pool blocks the person (Dave, 2026-12-08).
  const source = limitSource(id, v, v.budget);
  if (!text.includes(source)) problems.push(`effective budget doesn't say where it comes from: "${source}"`);
  const stuck = unusableLeft(id, v, v.budget);
  if (stuck && !text.includes(stuck)) problems.push(`blocked by a shared pool, but doesn't say "${stuck}"`);
  // The card leads with what the person can really spend (option A, Dave 2026-12-08), and a pool that sets it has its own bar.
  const spend = leftToSpend(v);
  if (!new RegExp(`\\${usd(spend.usd)}\\s+left to spend this month`).test(text)) problems.push(`doesn't lead with "${usd(spend.usd)} left to spend this month"`);
  if (spend.by && spend.by.id !== v.budget.id && !text.includes(`${usd(spend.by.consumedUsd)} of ${usd(spend.by.limitUsd)} consumed`)) problems.push(`no bar for ${spend.by.name}, which sets what is left to spend`);
  problems.push(...(await chartProblems(page, personConsumption(id, budgets))));
  const headings = await page.evaluate(() => [...document.querySelectorAll('.pace-side-panel h2')].map(h => h.textContent?.trim() ?? ''));
  for (const want of ['Consumption', 'Effective budget', 'Per-user limit']) if (!headings.includes(want)) problems.push(`no "${want}" section heading`);
  // No View on the person's own limit: it only opens the same limit again (Dave, 2026-12-01).
  const ownView = await page.evaluate(() => {
    const table = document.querySelector('.pace-side-panel table');
    return [...(table?.querySelectorAll('tbody tr') ?? [])].some(tr => /Override/.test(tr.textContent ?? '') && /\bView\b/.test(tr.textContent ?? ''));
  });
  if (ownView) problems.push('their own per-user limit row has a View button');
  // Chips sit on their own row under the name, and no chip repeats its section's name.
  const chipProblems = await page.evaluate(() => {
    const found: string[] = [];
    for (const table of document.querySelectorAll('.pace-side-panel table')) {
      for (const tr of table.querySelectorAll('tbody tr')) {
        const cell = tr.querySelectorAll('td')[table === document.querySelector('.pace-side-panel table') ? 1 : 0];
        const name = cell?.querySelector('span, p');
        const nameBox = name?.getBoundingClientRect();
        for (const chip of cell?.querySelectorAll('[class*="token"], [class*="Token"]') ?? []) {
          if (nameBox && chip.getBoundingClientRect().top < nameBox.bottom - 2) found.push(`chip "${chip.textContent?.trim()}" sits beside the name, not under it`);
          if (chip.textContent?.trim() === 'Shared pool' && table !== document.querySelector('.pace-side-panel table')) found.push('a "Shared pool" chip repeats the section name');
        }
      }
    }
    return [...new Set(found)];
  });
  return [...problems, ...chipProblems];
}

// ---- the consumption chart (Dave, 2026-12-01: "passes $2,000, but the limit adjusts to $5,000?") ----
// The sentence above the chart names the monthly limit and the day December passes it, as the line does.
async function chartProblems(page: Page, series: ConsumptionSeries): Promise<string[]> {
  if (!(series.limitUsd > 0)) return [];
  const problems: string[] = [];
  const svg = await page.evaluate(() => document.querySelector('.pace-side-panel svg.recharts-surface')?.textContent ?? '');
  // No words on the limit line and no "Budgets reset" (Dave, 2026-12-01: "it just creates a lot of problems").
  if (/ for (Nov|Dec)\b/.test(svg)) problems.push('chart has words on the limit line (removed, Dave 2026-12-01)');
  if (/Budgets reset/.test(svg)) problems.push('chart shows "Budgets reset" (removed, Dave 2026-12-01)');
  const text = await panelText(page);
  if (!text.includes(`The ${usd(series.limitUsd)} limit starts again Dec 1`)) problems.push(`chart sentence does not name the ${usd(series.limitUsd)} limit`);
  if (series.crossing && !text.includes(`pass it on ${series.crossing.label}`)) problems.push(`chart sentence should say December passes it on ${series.crossing.label}`);
  if (!series.crossing && /forecast to pass it/.test(text)) problems.push('chart sentence says December passes the limit, the line does not');
  return problems;
}

// ---- budget panels ----
async function budgetProblems(page: Page, b: BudgetRow): Promise<string[]> {
  const problems: string[] = [];
  const {title, subtitle} = await header(page);
  const personal = b.kind === 'Person' && b.personIds.length === 1;
  if (personal) {
    if (title !== 'Per-user limit') problems.push(`a one-person limit should be titled "Per-user limit", not "${title}"`);
    if (subtitle !== personName(b.personIds[0])) problems.push(`subtitle should be the person's name, not "${subtitle}"`);
    // The first picture in the panel is the header's avatar.
    const photo = await page.evaluate(() => /\/avatars\/avatar-/.test(document.querySelector('.pace-side-panel img')?.getAttribute('src') ?? ''));
    if (photo) problems.push('a limit shows a person photo instead of the limit avatar');
  } else if (title !== b.name) problems.push(`title is "${title}", expected "${b.name}"`);
  const text = await panelText(page);
  if (!text.includes(b.status)) problems.push(`status "${b.status}" is not shown`);
  if (!text.includes(`${b.consumedPercent}% consumed`)) problems.push(`doesn't show ${b.consumedPercent}% consumed`);
  // The agent's suggestion banner (Dave, 2026-12-01): shown exactly when the data calls for it, with its two actions.
  const tip = limitSuggestion(b, budgets);
  if (tip) {
    if (!text.includes(tip.text)) problems.push(`suggestion banner missing: "${tip.text}"`);
    if (text.includes(tip.action)) problems.push(`suggestion banner still has the "${tip.action}" button (removed, Dave 2026-12-01)`);
    const edits = await page.locator('.pace-side-panel').getByRole('button', {name: 'Edit budget', exact: true}).count();
    if (edits < 2) problems.push('suggestion banner has no Edit budget button');
    // Edit budget is the banner's only button, a secondary one.
    const banner = page.locator('.pace-side-panel').getByRole('button', {name: 'Edit budget', exact: true}).first();
    if ((await banner.getAttribute('data-variant')) !== 'secondary') problems.push('banner Edit budget is not a secondary button');
    // Astryx's Banner, with buttons in the banner's own colour: a tint of it, the label and icon in its text colour (Dave, 2026-12-01).
    const tint = await page.evaluate(() => {
      const banner = document.querySelector('.pace-side-panel .astryx-banner');
      if (!banner) return ['the suggestion is not an Astryx Banner'];
      const found: string[] = [];
      const probe = document.createElement('i');
      probe.style.color = `var(--color-on-${banner.getAttribute('data-status')}-muted)`;
      banner.appendChild(probe);
      const ink = getComputedStyle(probe).color;
      probe.remove();
      for (const b of banner.querySelectorAll<HTMLElement>('button')) {
        const st = getComputedStyle(b);
        if (st.color !== ink) found.push(`banner button "${b.textContent?.trim()}" text is ${st.color}, not the banner's ${ink}`);
        if (!st.backgroundColor.startsWith('rgba(')) found.push(`banner button "${b.textContent?.trim()}" is a solid ${st.backgroundColor}, not a tint of the banner`);
      }
      return found;
    });
    problems.push(...tint);
  } else if (/December's forecast is/.test(text)) problems.push('shows a suggestion banner the data does not call for');
  if (/Alert at \d+%/.test(text)) problems.push('shows the "Alert at …%" line (removed, Dave 2026-12-01)');
  problems.push(...(await chartProblems(page, budgetConsumption(b))));
  if (b.kind === 'Org-wide') {
    for (const tab of ['Users', 'Groups', 'Agents', 'Models']) {
      if (!(await page.locator('.pace-side-panel').getByText(tab, {exact: true}).count())) problems.push(`no ${tab} tab in Top consumers`);
    }
    // Same users and percentages as the Overview's Top users.
    for (const u of topUsers(budgets, 8)) {
      if (!text.includes(u.name)) problems.push(`Top consumers is missing ${u.name}, who is on the Overview`);
      else if (!text.includes(`${percent(u.consumedUsd, u.limitUsd)}%`)) problems.push(`${u.name}'s percentage differs from the Overview`);
    }
  }
  return problems;
}

async function main() {
  const browser = await chromium.launch();
  for (const width of widths) {
    const page = await browser.newPage({viewport: {width, height: 900}, reducedMotion: 'reduce'});
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${base}/budgets`, {waitUntil: 'networkidle', timeout: 120_000});
    await page.waitForFunction(() => !!(window as unknown as {__paceUi?: object}).__paceUi);
    const open = (kind: 'budget' | 'person', id: string) =>
      page.evaluate(([k, i]) => {
        const ui = (window as unknown as {__paceUi: {openBudget: (id: string) => void; openPerson: (id: string) => void}}).__paceUi;
        if (k === 'budget') ui.openBudget(i);
        else ui.openPerson(i);
      }, [kind, id] as const);

    const run = async (kind: 'budget' | 'person', id: string, check: () => Promise<string[]>) => {
      errors.length = 0;
      await open(kind, id);
      await page.waitForSelector('.pace-side-panel h1', {timeout: 10_000}).catch(() => {});
      await page.waitForTimeout(250);
      const problems = [...(await layoutProblems(page)), ...(await check()), ...errors.map(e => `browser error: ${e.slice(0, 120)}`)].map(p => `${width}px: ${p}`);
      // The whole panel, not only what fits on screen: one picture per screenful, scrolling its content.
      const shots: string[] = [];
      const steps = await page.evaluate(() => {
        const scroller = [...document.querySelectorAll<HTMLElement>('.pace-side-panel *')].find(el => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY));
        if (!scroller) return 1;
        scroller.dataset.evalScroller = '1';
        scroller.scrollTop = 0;
        return Math.min(6, Math.ceil(scroller.scrollHeight / (scroller.clientHeight * 0.85)));
      });
      for (let n = 0; n < steps; n++) {
        if (n) await page.evaluate(k => {
          const el = document.querySelector<HTMLElement>('[data-eval-scroller]');
          if (el) el.scrollTop = el.clientHeight * 0.85 * k;
        }, n);
        await page.waitForTimeout(120);
        const path = `shots/${kind}-${id}-${width}-${n + 1}.png`;
        await page.locator('.pace-side-panel').screenshot({path: join(out, path)}).catch(() => {});
        shots.push(path);
      }
      const existing = results.find(r => r.id === id && r.kind === kind);
      const title = kind === 'person' ? personName(id) : (budgets.find(b => b.id === id)?.name ?? id);
      if (existing) existing.problems.push(...problems);
      else results.push({id, kind, title, problems, shots});
      await page.keyboard.press('Escape');
    };

    for (const b of budgets.filter(x => !only || only.includes(x.id))) await run('budget', b.id, () => budgetProblems(page, b));
    for (const id of personIds) await run('person', id, () => personProblems(page, id));
    // Nested panels (Dave, 2026-12-01): View inside a panel opens the next one at once, in the same panel (no slide),
    // with a Back button; Back and the browser's Back return to the panel before, never to another page.
    const first = budgets.find(b => b.kind === 'Org-wide' && (!only || only.includes(b.id)));
    if (first) {
      await run('budget', first.id, async () => {
        const found: string[] = [];
        const panel = page.locator('.pace-side-panel');
        const startUrl = page.url();
        if (await panel.getByRole('button', {name: 'Back', exact: true}).count()) found.push('a first panel shows Back');
        await panel.evaluate(el => el.setAttribute('data-eval-same', '1'));
        await panel.getByRole('button', {name: 'View', exact: true}).first().click();
        await page.waitForTimeout(300);
        if (!(await page.locator('.pace-side-panel[data-eval-same]').count())) found.push('the next panel slid in as a new panel instead of switching at once');
        const back = panel.getByRole('button', {name: 'Back', exact: true});
        if (!(await back.count())) found.push('a nested person panel has no Back button');
        else {
          const order = await panel.evaluate(el => [...el.querySelectorAll('header button, .astryx-layout-header button')].map(b => b.textContent?.trim() || b.getAttribute('aria-label')));
          if (order.indexOf('Back') !== order.indexOf('View profile') - 1) found.push(`Back is not just left of View profile: ${order.join(', ')}`);
        }
        // One more level: a budget from the person's panel, Back sits left of the close button.
        await panel.getByRole('button', {name: 'View', exact: true}).first().click();
        await page.waitForTimeout(300);
        const order = await panel.evaluate(el => [...el.querySelectorAll('.astryx-layout-header button')].map(b => b.textContent?.trim() || b.getAttribute('aria-label')));
        if (order.slice(-2).join(',') !== 'Back,Close') found.push(`a nested budget panel should end with Back, Close: ${order.join(', ')}`);
        await panel.getByRole('button', {name: 'Back', exact: true}).click();
        await page.waitForTimeout(300);
        if (!(await panel.getByRole('button', {name: 'View profile', exact: true}).count())) found.push('Back did not return to the person panel');
        await page.goBack();
        await page.waitForTimeout(500);
        const title = (await panel.locator('h1').count()) ? await panel.locator('h1').textContent() : '';
        if (title !== first.name) found.push(`the browser's Back went to "${title || 'nothing'}", not to ${first.name}`);
        if (page.url() !== startUrl) found.push(`the browser's Back left the page for ${page.url()}`);
        return found;
      });
    }
    // A button that opens a page shows a spinner to its right while that page loads (Dave, 2026-12-01).
    // The next page is held back for 3 s so the loading state can be seen.
    const slow = budgets.find(b => !only || only.includes(b.id));
    if (slow) {
      await run('budget', slow.id, async () => {
        await page.route('**/edit*', async r => {
          await new Promise(done => setTimeout(done, 3000));
          await r.continue().catch(() => {});
        });
        await page.locator('.pace-side-panel').getByRole('button', {name: 'Edit budget', exact: true}).last().click();
        await page.waitForTimeout(400);
        const spinner = await page.locator('.pace-side-panel .pace-spin-in').count();
        await page.unroute('**/edit*');
        await page.goto(`${base}/budgets`, {waitUntil: 'networkidle', timeout: 120_000});
        await page.waitForFunction(() => !!(window as unknown as {__paceUi?: object}).__paceUi);
        return spinner ? [] : ['Edit budget shows no spinner while the edit page loads'];
      });
    }
    await page.close();
  }
  await browser.close();

  const failed = results.filter(r => r.problems.length);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const rows = results
    .sort((a, z) => z.problems.length - a.problems.length)
    .map(
      r => `<section class="${r.problems.length ? 'bad' : 'ok'}"><h2>${r.problems.length ? '✗' : '✓'} ${esc(r.title)} <small>${r.kind} · ${r.id}</small></h2>
${r.problems.length ? `<ul>${r.problems.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : '<p>No problems found.</p>'}
<div class="shots">${r.shots.map(src => `<img loading="lazy" src="${src}" alt="${esc(r.title)} side panel">`).join('')}</div></section>`,
    )
    .join('\n');
  writeFileSync(
    join(out, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Side panel evaluation</title>
<style>body{font:14px system-ui;margin:24px;background:#f4f5f6;color:#1d2329}section{background:#fff;border-radius:8px;padding:16px 24px;margin:0 0 16px}
.bad h2{color:#b42318}.ok h2{color:#2e7d32}small{color:#5b6670;font-weight:400}img{width:360px;border:1px solid #dde1e4;border-radius:4px}.shots{display:flex;gap:8px;overflow-x:auto}</style>
<h1>Side panel evaluation</h1><p>${results.length} panels at ${widths.join(' and ')} px wide. ${failed.length} with problems. Run on ${new Date().toISOString().slice(0, 16)}.</p>
${rows}`,
  );
  console.log(`${results.length} panels checked at ${widths.join(' and ')} px. ${failed.length} with problems. Report: eval-report/index.html`);
  for (const r of failed) {
    console.log(`\n✗ ${r.title} (${r.kind} ${r.id})`);
    for (const p of r.problems) console.log(`  - ${p}`);
  }
  process.exit(failed.length ? 1 : 0);
}

main();
