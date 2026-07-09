/**
 * Headless smoke test: serves the production build and drives the app.
 * Run: node e2e/smoke.mjs   (expects `npm run build` output in dist/)
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = join(dist, urlPath === '/' ? 'index.html' : urlPath.slice(1));
  if (!existsSync(file)) file = join(dist, 'index.html');
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

await new Promise((resolve) => server.listen(0, resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});

let failures = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    failures++;
    console.error(`FAIL ${name}: ${err.message}`);
  }
};

// --- Guided mode boots with Ada preset ------------------------------------
await page.goto(base, { waitUntil: 'networkidle' });
await check('guided wizard renders step 1', async () => {
  await page.getByRole('heading', { name: /Step 1 of 6/ }).waitFor({ timeout: 10000 });
});
await check('Ada preset loaded (community name field)', async () => {
  const value = await page.getByLabel(/Community or system name/).inputValue();
  if (!value.includes('Ada')) throw new Error(`expected Ada, got "${value}"`);
});

// --- Walk the wizard to results --------------------------------------------
await check('wizard walks to results', async () => {
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /Next|See results/ }).click();
  }
  await page.getByRole('heading', { name: /Step 6 of 6/ }).waitFor();
  await page.getByText('Average monthly bill (What-If)').waitFor();
});
await check('Ada current bill $56.99 appears', async () => {
  await page.getByText('now $56.99').waitFor({ timeout: 5000 });
});

// --- Advanced mode: edit a rate, results update ----------------------------
await check('advanced mode renders panels + results', async () => {
  await page.getByRole('button', { name: 'Advanced' }).click();
  await page.getByText('Community information').waitFor();
  await page.getByText('What-If rate structure').waitFor();
});
await check('editing base rate updates the what-if bill', async () => {
  const panel = page.locator('.card', { hasText: 'What-If rate structure' }).first();
  const baseInput = panel.getByLabel(/Base rate \(fixed monthly charge\)/);
  await baseInput.fill('30');
  await page.getByText('$73.91').first().waitFor({ timeout: 5000 }); // 62.41 - 18.5 + 30
});

// --- Advisor tab -----------------------------------------------------------
await check('advisor tab shows recommendations and Apply works', async () => {
  await page.getByRole('tab', { name: 'Financial Advisor' }).click();
  await page.getByText('Recommended rate implementation plan').waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /Apply target to What-If/ }).click();
  await page.getByText('Applied to What-If').waitFor();
});

// --- Deep link round trip ---------------------------------------------------
await check('profileUrl deep link loads a hosted profile (Power Pages hook)', async () => {
  // A fresh page: external systems deep-link into a new tab / fresh load.
  const linkPage = await browser.newPage();
  const url = `${base}#/advanced?profileUrl=${encodeURIComponent(base + 'profiles/madill.json')}`;
  await linkPage.goto(url, { waitUntil: 'networkidle' });
  await linkPage
    .locator('header .navbar-brand')
    .getByText(/Madill/)
    .waitFor({ timeout: 10000 });
  await linkPage.close();
});

// --- Phase 1/2 features: distributions, overrides, budget changes ----------
await check('usage distribution editor changes revenue', async () => {
  await page.getByRole('tab', { name: /Revenue|Financial Health/ }).first().click().catch(() => {});
  const before = await page.locator('body').innerText();
  const classesCard = page.locator('.card', { hasText: 'Customer classes' }).first();
  await classesCard.getByLabel(/Enter a usage distribution/).first().check();
  await classesCard.getByLabel('Bin 1 monthly usage in gallons').waitFor({ timeout: 5000 });
  // Spread usage across tiers: revenue must differ from the single-average model.
  await classesCard.getByLabel('Bin 1 monthly usage in gallons').fill('1000');
  await classesCard.getByLabel('Bin 2 monthly usage in gallons').fill('12000');
  await page.waitForTimeout(700);
  const after = await page.locator('body').innerText();
  if (before === after) throw new Error('results did not change after entering a distribution');
  // Turn it back off to leave later checks deterministic.
  await classesCard.getByLabel(/Enter a usage distribution/).first().uncheck();
  await page.waitForTimeout(400);
});
await check('per-class rate override editor appears', async () => {
  const classesCard = page.locator('.card', { hasText: 'Customer classes' }).first();
  await classesCard.getByLabel(/This class has its own rate structure/).first().check();
  await classesCard.getByLabel('Tier 1 rate per 1,000 gallons').first().waitFor({ timeout: 5000 });
  await classesCard.getByLabel(/This class has its own rate structure/).first().uncheck();
  await page.waitForTimeout(400);
});
await check('planned budget change raises the revenue need', async () => {
  const before = await page.locator('body').innerText();
  const finCard = page.locator('.card', { hasText: 'Financial information' }).first();
  await finCard.getByRole('button', { name: '+ Add budget change' }).click();
  await finCard.getByLabel('Budget change 1 annual amount in dollars').fill('250000');
  await finCard.getByLabel('Budget change 1 start year').fill('1');
  await page.waitForTimeout(700);
  // The What-If snapshot analyzes year 1, so results must reflect the +$250k need.
  const after = await page.locator('body').innerText();
  if (before === after) throw new Error('results did not change after adding a budget change');
  await finCard.getByRole('button', { name: 'Remove budget change 1' }).click();
  await page.waitForTimeout(400);
});

// --- Show Math --------------------------------------------------------------
await check('Show Math renders calculation traces', async () => {
  await page.getByRole('tab', { name: 'Bills & Affordability' }).click();
  await page.getByRole('button', { name: 'Show Math' }).click();
  await page.getByText('Monthly bill', { exact: true }).first().waitFor({ timeout: 5000 });
});

await check('no console/page errors', async () => {
  const real = errors.filter((e) => !e.includes('favicon'));
  if (real.length > 0) throw new Error(real.slice(0, 5).join(' | '));
});

await page.screenshot({ path: 'e2e/smoke-advanced.png', fullPage: false });
await browser.close();
server.close();
console.log(failures === 0 ? 'SMOKE OK' : `SMOKE FAILURES: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
