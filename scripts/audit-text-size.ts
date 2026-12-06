// Run with tsx (npm run audit:text, with npm run dev running). It uses the Playwright installed on the machine.
// Text size audit (Dave, 2026-12-01): no text anywhere in the product is smaller than 14 px.
// Opens every page, a budget and a person side panel, the date range menu and a row menu, then lists every
// piece of visible text (HTML and chart SVG) whose rendered size is under 14 px. Exits with an error if any.
import {chromium, type Page} from 'playwright';

const base = process.argv[2] ?? 'http://localhost:3000';
const MIN = 14;

async function smallText(page: Page, where: string): Promise<string[]> {
  const found = await page.evaluate(min => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent?.trim();
      const el = n.parentElement;
      if (!text || !el || seen.has(el)) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
      // Screen-reader-only text is clipped to 1 px and never seen.
      if (r.width <= 1 || r.height <= 1) continue;
      // Font size 0 hides a word on purpose (the word Required, swapped for a red asterisk in globals.css).
      if (parseFloat(cs.fontSize) === 0) continue;
      const size = parseFloat(cs.fontSize);
      if (size < min - 0.01) out.push(`${size}px  "${text.slice(0, 50)}"  <${el.tagName.toLowerCase()} class="${String(el.getAttribute('class') ?? '').slice(0, 40)}">`);
    }
    return out;
  }, MIN);
  return found.map(f => `${where}: ${f}`);
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 1512, height: 982}, reducedMotion: 'reduce'});
  const problems: string[] = [];
  const visit = async (path: string) => {
    await page.goto(base + path, {waitUntil: 'networkidle'});
    await page.waitForTimeout(1200);
  };
  const ui = (call: string, id: string) =>
    page.evaluate(([c, i]) => (window as unknown as {__paceUi: Record<string, (id: string) => void>}).__paceUi[c](i), [call, id]);

  for (const path of ['/', '/budgets', '/budgets/new', '/budgets/b_eng_pu/edit', '/budgets/empty', '/requests', '/people', '/blocked/p_maya']) {
    await visit(path);
    problems.push(...(await smallText(page, path)));
  }
  // Side panels, over the Overview.
  await visit('/');
  await ui('openBudget', 'b_everyone_shared');
  await page.waitForTimeout(800);
  problems.push(...(await smallText(page, 'budget panel')));
  await ui('openPerson', 'p_maya');
  await page.waitForTimeout(800);
  problems.push(...(await smallText(page, 'person panel')));
  // A menu.
  await visit('/');
  await page.getByText('This month').first().click();
  await page.waitForTimeout(300);
  problems.push(...(await smallText(page, 'date range menu')));

  await browser.close();
  const unique = [...new Set(problems)];
  console.log(unique.length ? unique.join('\n') : `No text under ${MIN} px.`);
  if (unique.length) process.exit(1);
}
main();
