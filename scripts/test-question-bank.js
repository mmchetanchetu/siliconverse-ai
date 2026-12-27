const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  const base = 'http://localhost:3001';
  const body = () => page.evaluate(() => document.body.innerText);
  let failed = 0;
  const check = (cond, msg) => { if (cond) console.log('[PASS]', msg); else { failed++; console.log('[FAIL]', msg); } };

  await page.goto(base + '/question-bank', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  const before = await body();
  await page.getByText(/In SystemVerilog, what is the difference between logic and reg\?/).first().click();
  await page.getByRole('button', { name: 'Close question' }).waitFor({ timeout: 8000 });
  const after = await body();
  check(after !== before && /Explanation|synonymous 4-state/i.test(after), 'detail modal opens');
  check(after.includes('Explanation'), 'Explanation in modal');
  await page.getByRole('button', { name: 'Close question' }).click();
  await page.waitForTimeout(400);
  check((await page.getByRole('button', { name: 'Close question' }).count()) === 0, 'modal closes');

  await page.getByRole('button', { name: 'STA', exact: true }).click();
  await page.waitForTimeout(400);
  let text = await body();
  check(text.includes('difference between setup and hold violations'), 'STA question shown');
  check(!text.includes('2-bit counter'), 'non-STA hidden');

  await page.goto(base + '/question-bank', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Beginner', exact: true }).click();
  await page.waitForTimeout(400);
  text = await body();
  check(text.includes('difference between logic and reg'), 'beginner question shown');
  check(!text.includes('UVM build_phase'), 'intermediate hidden under Beginner');

  await page.goto(base + '/question-bank', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.getByPlaceholder(/Search questions/i).fill('DFT');
  await page.waitForTimeout(400);
  text = await body();
  check(text.includes('scan chains'), 'DFT question shown in search');
  check(!/2-bit counter/i.test(text), 'unrelated hidden in DFT search');

  await page.goto(base + '/question-bank', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.getByPlaceholder(/Search questions/i).fill('zzzznotaquestion');
  await page.getByText('No questions found').waitFor({ timeout: 6000 });
  await page.getByRole('button', { name: 'Clear Filters' }).click();
  await page.waitForTimeout(400);
  check((await page.getByPlaceholder(/Search questions/i).inputValue()) === '', 'search cleared');
  check((await body()).includes('2-bit counter'), 'questions restored');

  await page.goto(base + '/question-bank?q=UVM', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  text = await body();
  check(text.includes('Explain the difference between UVM build_phase and run_phase.'), 'UVM query shown');
  check(!text.includes('2-bit counter'), 'non-UVM hidden for q=UVM');
  check((await page.getByPlaceholder(/Search questions/i).inputValue()) === 'UVM', 'search prefilled');

  await page.goto(base + '/question-bank', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.getByText(/In SystemVerilog, what is the difference between logic and reg\?/).first().click();
  await page.getByRole('button', { name: /Practice in Mock Interview/i }).click();
  await page.waitForURL(/\/interviews/, { timeout: 12000 });
  check(true, 'Practice in Mock Interview navigates to /interviews');

  console.log(failed === 0 ? 'ALL QUESTION BANK CHECKS PASSED' : `${failed} FAILED`);
  await browser.close();
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
