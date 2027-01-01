/**
 * SiliconVerse AI — End-to-End browser test suite
 *
 * Usage:
 *   node scripts/e2e-test.js
 *   E2E_BASE_URL=http://localhost:3000 node scripts/e2e-test.js
 *
 * Uses the locally installed Microsoft Edge via playwright-core (no browser download).
 * Writes a markdown report to e2e-report.md and failure screenshots to e2e-artifacts/.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright-core');

const BASE = (process.env.E2E_BASE_URL || 'https://siliconverse-ai.vercel.app').replace(/\/$/, '');
const ARTIFACTS = path.join(__dirname, '..', 'e2e-artifacts');
const REPORT = path.join(__dirname, '..', 'e2e-report.md');

fs.mkdirSync(ARTIFACTS, { recursive: true });
for (const file of fs.readdirSync(ARTIFACTS)) {
  try {
    fs.unlinkSync(path.join(ARTIFACTS, file));
  } catch {}
}

const results = [];
let page;
let context;
let browser;
let consoleErrors = [];
let pageErrors = [];
const dialogs = [];

function record(group, name, status, detail = '') {
  results.push({ group, name, status, detail });
  const icon = status === 'PASS' ? 'PASS' : status === 'FAIL' ? 'FAIL' : 'SKIP';
  console.log(`[${icon}] ${group} :: ${name}${detail ? ' — ' + detail : ''}`);
}

async function step(group, name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    record(group, name, 'PASS', detail || `${Date.now() - started}ms`);
    return true;
  } catch (error) {
    const msg = (error && error.message ? error.message : String(error)).split('\n')[0].slice(0, 300);
    try {
      if (page) {
        const safe = name.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 50);
        await page.screenshot({ path: path.join(ARTIFACTS, `${safe}.png`), fullPage: false });
      }
    } catch {}
    record(group, name, 'FAIL', msg);
    return false;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function goto(pathname, opts = {}) {
  const response = await page.goto(BASE + pathname, { waitUntil: 'domcontentloaded', timeout: 45000, ...opts });
  await page.waitForTimeout(600);
  return response;
}

async function bodyText() {
  return (await page.locator('body').innerText()).replace(/\s+/g, ' ');
}

async function assertHealthyPage(expectedText) {
  const text = await bodyText();
  assert(!/Application error|Unhandled Runtime Error|This page could not be found|Internal Server Error|a client-side exception has occurred/i.test(text), 'page shows an error state');
  if (expectedText) {
    assert(new RegExp(expectedText, 'i').test(text), `expected text "${expectedText}" not found`);
  }
  return text;
}

async function waitPath(pathname, timeout = 20000) {
  await page.waitForURL((url) => url.pathname === pathname, { timeout });
}

async function clickSidebar(href) {
  const link = page.locator(`aside a[href="${href}"]`).first();
  await link.waitFor({ state: 'visible', timeout: 15000 });
  await link.scrollIntoViewIfNeeded();
  await link.click();
}

async function fillAuth(email, password, fullName) {
  if (fullName !== undefined) await page.locator('#fullName').fill(fullName);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
}

const stamp = Date.now();
const TEST_USER = {
  name: 'E2E Test User',
  email: `e2e.${stamp}@example.com`,
  password: 'TestPass123!',
  newPassword: 'NewTestPass456!',
};

const pages = [
  { href: '/dashboard', label: 'Dashboard', heading: 'Dashboard' },
  { href: '/learning-hub', label: 'Learning Hub', heading: 'Learning Hub' },
  { href: '/design-verification', label: 'Design Verification', heading: 'Design Verification' },
  { href: '/ai-assistant', label: 'AI Assistant', heading: 'AI Learning Assistant' },
  { href: '/roadmaps', label: 'Roadmaps', heading: 'Adaptive Learning Roadmaps' },
  { href: '/interviews', label: 'Interviews', heading: 'Interview Preparation' },
  { href: '/question-bank', label: 'Question Bank', heading: 'Question Bank' },
  { href: '/community', label: 'Community', heading: 'Community' },
  { href: '/analytics', label: 'Analytics', heading: 'Progress Analytics' },
  { href: '/layout', label: 'Layout Playground', heading: 'Physical Design' },
  { href: '/resume', label: 'Resume & Readiness', heading: 'ATS Score' },
];

async function main() {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  page = await context.newPage();

  let currentPageLabel = 'init';
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text().slice(0, 250);
      if (!/favicon|Failed to load resource.*(401|400)/i.test(text)) consoleErrors.push(`${currentPageLabel}: ${text}`);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(`${currentPageLabel}: ${String(err).slice(0, 250)}`));
  page.on('dialog', async (d) => {
    dialogs.push(`${currentPageLabel}: ${d.message()}`);
    try {
      await d.dismiss();
    } catch {}
  });

  // -------------------------------------------------------------------------
  // 1. Public pages
  // -------------------------------------------------------------------------
  await step('Public pages', 'Landing page / loads', async () => {
    currentPageLabel = '/';
    const res = await goto('/');
    assert(res && res.status() === 200, `HTTP ${res && res.status()}`);
    await assertHealthyPage('SiliconVerse AI');
  });

  await step('Public pages', 'Auth page /auth loads', async () => {
    currentPageLabel = '/auth';
    const res = await goto('/auth');
    assert(res && res.status() === 200, `HTTP ${res && res.status()}`);
    await assertHealthyPage('Welcome Back');
  });

  await step('Protected routes', 'Unauthenticated /dashboard redirects to /auth', async () => {
    currentPageLabel = '/dashboard (anon)';
    await goto('/dashboard');
    await page.waitForURL(/\/auth/, { timeout: 15000 });
    await assertHealthyPage('Welcome Back');
  });

  await step('Protected routes', 'Unauthenticated /settings redirects to /auth', async () => {
    currentPageLabel = '/settings (anon)';
    await goto('/settings');
    await page.waitForURL(/\/auth/, { timeout: 15000 });
    await assertHealthyPage('Welcome Back');
  });

  // -------------------------------------------------------------------------
  // 2. Auth UI + sign up
  // -------------------------------------------------------------------------
  await step('Auth UI', '"Sign up" toggle shows Create Account form', async () => {
    currentPageLabel = '/auth';
    await goto('/auth');
    await page.getByRole('button', { name: 'Sign up' }).click();
    await page.waitForTimeout(300);
    await assertHealthyPage('Create Account');
    assert(await page.locator('#fullName').isVisible(), 'Full Name field not visible');
  });

  await step('Auth UI', '"Sign in" toggle returns to Welcome Back', async () => {
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForTimeout(300);
    await assertHealthyPage('Welcome Back');
    assert((await page.locator('#fullName').count()) === 0, 'Full Name field still visible');
  });

  await step('Auth', 'Sign up with new account redirects to /dashboard', async () => {
    currentPageLabel = '/auth (signup)';
    await page.getByRole('button', { name: 'Sign up' }).click();
    await page.waitForTimeout(200);
    await fillAuth(TEST_USER.email, TEST_USER.password, TEST_USER.name);
    await page.getByRole('button', { name: 'Create Account' }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 30000 });
    await assertHealthyPage('Dashboard');
    return `account ${TEST_USER.email}`;
  });

  await step('Auth', 'Topbar shows signed-in user + Sign out button', async () => {
    currentPageLabel = '/dashboard';
    await page.waitForTimeout(1200);
    const text = await bodyText();
    assert(text.includes(TEST_USER.name), 'user name not shown in topbar');
    assert((await page.getByRole('button', { name: 'Sign out' }).count()) > 0, 'Sign out button missing');
  });

  await step('Auth', 'Session persists after reload', async () => {
    currentPageLabel = '/dashboard';
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    const text = await bodyText();
    assert(text.includes(TEST_USER.name), 'user name missing after reload (session lost)');
    assert(page.url().includes('/dashboard'), 'unexpected redirect after reload: ' + page.url());
  });

  await step('Auth', 'Sign out returns to /auth', async () => {
    currentPageLabel = '/dashboard (sign out)';
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL(/\/auth/, { timeout: 20000 });
    await assertHealthyPage('Welcome Back');
  });

  await step('Auth', 'Signed-out /dashboard is blocked again', async () => {
    currentPageLabel = '/dashboard (anon)';
    await goto('/dashboard');
    await page.waitForURL(/\/auth/, { timeout: 15000 });
  });

  await step('Auth', 'Wrong password shows form error and resets button', async () => {
    currentPageLabel = '/auth (wrong pw)';
    await goto('/auth');
    await fillAuth(TEST_USER.email, 'WrongPass999');
    await page.getByRole('button', { name: 'Sign In' }).click();
    const alert = page.locator('form [role="alert"]');
    await alert.waitFor({ timeout: 20000 });
    const alertText = await alert.innerText();
    assert(/invalid email or password/i.test(alertText), `unexpected alert: ${alertText}`);
    await page.waitForTimeout(400);
    assert((await page.getByRole('button', { name: 'Sign In' }).count()) > 0, 'button stuck on Processing...');
  });

  await step('Auth', 'Valid sign in redirects to /dashboard', async () => {
    currentPageLabel = '/auth (sign in)';
    await fillAuth(TEST_USER.email, TEST_USER.password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 30000 });
    await assertHealthyPage('Dashboard');
    await page.waitForTimeout(1000);
    assert((await bodyText()).includes(TEST_USER.name), 'user name not shown after sign in');
  });

  // -------------------------------------------------------------------------
  // 3. Sidebar navigation (each tab)
  // -------------------------------------------------------------------------
  for (const item of pages) {
    await step('Sidebar tab', `${item.label} (${item.href})`, async () => {
      currentPageLabel = item.href;
      await clickSidebar(item.href);
      await waitPath(item.href, 20000);
      await page.waitForTimeout(1200);
      await assertHealthyPage(item.heading);
    });
  }

  await step('Design Verification page', 'All tabs render content without errors (Company Prep, Roadmap, Interview Prep, Projects)', async () => {
    currentPageLabel = '/design-verification';
    await goto('/design-verification');
    await page.waitForTimeout(900);
    const errorsBefore = pageErrors.length;

    await page.getByRole('button', { name: 'Company Prep', exact: true }).click();
    await page.waitForTimeout(500);
    let text = await bodyText();
    assert(text.includes('NVIDIA') && text.includes('SystemVerilog/UVM Expert'), 'Company Prep tab content missing');

    await page.getByRole('button', { name: 'Roadmap', exact: true }).click();
    await page.waitForTimeout(400);
    text = await bodyText();
    assert(text.includes('Beginner DV Engineer Roadmap'), 'Roadmap tab content missing');

    await page.getByRole('button', { name: 'Interview Prep', exact: true }).click();
    await page.waitForTimeout(500);
    text = await bodyText();
    assert(text.includes('Beginner Level'), 'Interview Prep tab content missing');
    assert(text.includes('What is UVM and why do we need it?'), 'Interview Prep questions missing');
    assert(!text.includes('Something went wrong'), 'Interview Prep tab crashed into the error boundary');

    await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await page.waitForTimeout(400);
    text = await bodyText();
    assert(text.includes('UART Transmitter'), 'Projects tab content missing');
    assert(!text.includes('Something went wrong'), 'Projects tab crashed into the error boundary');
    assert(pageErrors.length === errorsBefore, `uncaught page error during DV tabs: ${pageErrors.slice(errorsBefore).join(' | ')}`);
  });

  await step('Sidebar tab', 'Profile (/profile) shows real user data and badges', async () => {
    currentPageLabel = '/profile';
    await clickSidebar('/profile');
    await waitPath('/profile');
    await page.waitForTimeout(1000);
    const text = await assertHealthyPage('Overview');
    assert(text.includes('Badges'), 'Badges section missing');
    assert(text.includes('Certifications'), 'Certifications section missing');
    assert(text.includes(TEST_USER.email), 'profile email not shown');
    assert(text.includes(TEST_USER.name), 'profile name not shown');
  });

  await step('Profile', '"Edit profile settings" link opens /settings', async () => {
    currentPageLabel = '/profile';
    await page.getByRole('link', { name: /Edit profile settings/i }).click();
    await waitPath('/settings');
    await assertHealthyPage('Settings');
  });

  // -------------------------------------------------------------------------
  // 4. Landing page buttons
  // -------------------------------------------------------------------------
  await step('Landing buttons', '"Start Learning" navigates to /learning-hub', async () => {
    currentPageLabel = '/';
    await goto('/');
    await page.getByRole('button', { name: /Start Learning/i }).click();
    await waitPath('/learning-hub', 12000);
  });

  await step('Landing buttons', '"View Documentation" navigates to /design-verification', async () => {
    currentPageLabel = '/';
    await goto('/');
    await page.getByRole('button', { name: /View Documentation/i }).click();
    await waitPath('/design-verification', 12000);
    await assertHealthyPage('Design Verification');
  });

  await step('Landing buttons', 'Domain card "Design Verification" navigates to /learning-hub', async () => {
    currentPageLabel = '/';
    await goto('/');
    const card = page.locator('[role="button"]').filter({ hasText: 'Design Verification' }).first();
    await card.click();
    await waitPath('/learning-hub', 12000);
  });

  await step('Landing buttons', 'Domain card "DFT" deep-links to /learning-hub?domain=dft', async () => {
    currentPageLabel = '/';
    await goto('/');
    const card = page.locator('[role="button"]').filter({ hasText: 'DFT' }).first();
    await card.click();
    await page.waitForURL(
      (url) => url.pathname === '/learning-hub' && url.searchParams.get('domain') === 'dft',
      { timeout: 12000 }
    );
    await page.waitForTimeout(700);
    assert((await bodyText()).includes('Scan Chains'), 'DFT topics not shown after domain deep link');
  });

  // -------------------------------------------------------------------------
  // 5. Dashboard buttons
  // -------------------------------------------------------------------------
  const headerButtons = [
    { testid: 'dashboard-header-interviews', name: 'Start Interview', target: '/interviews' },
    { testid: 'dashboard-header-learning', name: 'Browse Content', target: '/learning-hub' },
    { testid: 'dashboard-header-analytics', name: 'View all', target: '/analytics' },
  ];
  for (const action of headerButtons) {
    await step('Dashboard header', `"${action.name}" → ${action.target}`, async () => {
      currentPageLabel = '/dashboard';
      await goto('/dashboard');
      await page.waitForTimeout(800);
      await page.locator(`[data-testid="${action.testid}"]`).click();
      await waitPath(action.target, 12000);
    });
  }

  const quickActions = [
    { testid: 'quick-action-interviews', label: 'Start Interview', target: '/interviews' },
    { testid: 'quick-action-learning', label: 'Browse Content', target: '/learning-hub' },
    { testid: 'quick-action-certifications', label: 'View Certs', target: '/certifications' },
    { testid: 'quick-action-analytics', label: 'Weak Areas', target: '/analytics' },
  ];
  for (const action of quickActions) {
    await step('Dashboard quick actions', `${action.label} → ${action.target}`, async () => {
      currentPageLabel = '/dashboard';
      await goto('/dashboard');
      await page.waitForTimeout(800);
      await page.locator(`[data-testid="${action.testid}"]`).click();
      await waitPath(action.target, 12000);
      await page.waitForTimeout(500);
    });
  }

  // -------------------------------------------------------------------------
  // 5b. Onboarding wizard
  // -------------------------------------------------------------------------
  await step('Onboarding', '4-step onboarding wizard completes and returns to /dashboard', async () => {
    currentPageLabel = '/onboarding';
    await goto('/onboarding');
    await page.waitForTimeout(700);
    assert((await bodyText()).includes('Step 1 of 4'), 'step 1 not shown');
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: /Intermediate/ }).click();
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: /Design Verification/ }).click();
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: 'DV Engineer at NVIDIA', exact: true }).click();
    await page.getByRole('button', { name: /Finish Setup/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });
    await assertHealthyPage('Dashboard');
  });

  // -------------------------------------------------------------------------
  // 6. Topbar search
  // -------------------------------------------------------------------------
  await step('Topbar search', 'Search "UVM" navigates to /question-bank?q=UVM with filtered results', async () => {
    currentPageLabel = '/dashboard (search)';
    await goto('/dashboard');
    await page.waitForTimeout(900);
    const input = page.getByLabel('Search VLSI concepts');
    await input.fill('UVM');
    await input.press('Enter');
    await page.waitForURL(/\/question-bank\?q=UVM/, { timeout: 12000 });
    await page.waitForTimeout(900);
    const text = await bodyText();
    assert(text.includes('Explain the difference between UVM build_phase and run_phase.'), 'UVM question not shown');
    assert(!text.includes('2-bit counter'), 'unrelated question shown for UVM search');
    assert((await page.getByPlaceholder(/Search questions/i).inputValue()) === 'UVM', 'search box not pre-filled from query');
  });

  // -------------------------------------------------------------------------
  // 7. Learning Hub
  // -------------------------------------------------------------------------
  await step('Learning Hub', 'Default domain shows Design Verification topics + catalog stats', async () => {
    currentPageLabel = '/learning-hub';
    await goto('/learning-hub');
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Design Verification');
    assert(text.includes('SystemVerilog Basics'), 'SystemVerilog Basics topic missing');
    assert(/30\s+topics/i.test(text), 'expected 30 DV topics');
    assert(/96 lessons/.test(text), 'catalog lesson count missing');
  });

  await step('Learning Hub', 'Opening a topic renders markdown lesson + key concepts on a full page', async () => {
    await page.getByTestId('topic-card-design-verification-systemverilog-basics').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    const text = await bodyText();
    assert(text.toLowerCase().includes('key concepts'), 'Key Concepts missing in lesson page');
    assert(text.toLowerCase().includes('systemverilog / verilog'), 'code block language label missing');
    assert(text.includes('Overview'), 'rendered markdown heading missing');
    assert(!text.includes('## Overview'), 'markdown is being shown as raw text');
    assert(text.includes('Practice this topic'), 'practice links missing');
    await page.getByRole('button', { name: 'Close lesson' }).click();
    await page.waitForTimeout(400);
    assert((await page.getByTestId('lesson-drawer').count()) === 0, 'lesson page did not close');
  });

  await step('Learning Hub', 'Escape closes the lesson page and removes the topic URL param', async () => {
    await page.getByTestId('topic-card-design-verification-systemverilog-basics').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    assert((await page.getByTestId('lesson-drawer').count()) === 0, 'Escape did not close the lesson page');
    assert(!new URL(page.url()).searchParams.get('topic'), 'topic param still present after closing');
  });

  await step('Learning Hub', 'Prev/Next topic navigation works inside the lesson page', async () => {
    await page.getByTestId('topic-card-design-verification-systemverilog-basics').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /Next topic: OOP Concepts/ }).click();
    await page.waitForTimeout(400);
    assert((await bodyText()).includes('OOP Concepts'), 'next topic did not open');
    await page.getByRole('button', { name: /Previous topic: SystemVerilog Basics/ }).click();
    await page.waitForTimeout(400);
    assert((await bodyText()).includes('SystemVerilog Basics'), 'previous topic did not open');
    await page.getByRole('button', { name: 'Close lesson' }).click();
  });

  await step('Learning Hub', 'Switching domain to RTL Design shows real RTL content and updates the URL', async () => {
    await page.getByRole('button', { name: /RTL Design/ }).first().click();
    await page.waitForTimeout(500);
    assert(new URL(page.url()).searchParams.get('domain') === 'rtl-design', 'domain not reflected in URL');
    assert((await bodyText()).includes('Verilog Fundamentals'), 'RTL topic missing after domain switch');
    await page.getByTestId('topic-card-rtl-design-verilog-fundamentals').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    const text = await bodyText();
    assert(text.includes('Core building blocks'), 'topic-specific RTL content not shown');
    assert(text.includes('always_ff'), 'RTL code example not rendered');
    assert(!text.includes('What you will learn'), 'placeholder fallback content still shown');
    await page.getByRole('button', { name: 'Close lesson' }).click();
  });

  await step('Learning Hub', 'Deep link ?domain=dft&topic=atpg opens the ATPG lesson directly', async () => {
    await goto('/learning-hub?domain=dft&topic=atpg');
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    const text = await bodyText();
    assert(text.includes('ATPG'), 'ATPG lesson page missing');
    assert(text.includes('Fault models'), 'ATPG lesson body not rendered');
    assert(text.includes('ATPG flow'), 'ATPG lesson section missing');
    await page.keyboard.press('Escape');
  });

  await step('Learning Hub', 'Search "ATPG" finds and opens the DFT topic', async () => {
    await goto('/learning-hub');
    await page.waitForTimeout(800);
    await page.getByLabel('Search learning topics').fill('ATPG');
    await page.waitForTimeout(500);
    const text = await bodyText();
    assert(text.includes('Search results for "ATPG"'), 'search results heading missing');
    assert(text.includes('DFT'), 'DFT domain not shown in search results');
    await page.getByTestId('topic-card-dft-atpg').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    assert((await bodyText()).includes('Fault models'), 'ATPG content not shown');
    await page.getByRole('button', { name: 'Close lesson' }).click();
  });

  await step('Learning Hub', 'Search matches lesson body/key concepts, not only topic names', async () => {
    await page.getByLabel('Search learning topics').fill('covergroup');
    await page.waitForTimeout(500);
    const text = await bodyText();
    assert(text.includes('Coverage'), 'body/key-concept search did not find Coverage');
    await page.getByTestId('topic-card-design-verification-coverage').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    assert((await bodyText()).includes('covergroup'), 'coverage lesson body missing');
    await page.getByRole('button', { name: 'Close lesson' }).click();
  });

  await step('Learning Hub', 'Difficulty filter narrows the topic list', async () => {
    await page.getByRole('button', { name: 'Clear search' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Beginner', exact: true }).click();
    await page.waitForTimeout(400);
    const text = await bodyText();
    assert(text.includes('OOP Concepts'), 'beginner topic missing after filter');
    assert(!text.includes('Assertions (SVA)'), 'intermediate topic still visible under Beginner filter');
    await page.getByRole('button', { name: 'All levels', exact: true }).click();
  });

  await step('Learning Hub', 'Signed-in progress: mark complete persists through reload and can be undone', async () => {
    await goto('/learning-hub?domain=sta');
    await page.waitForTimeout(800);
    await page.getByTestId('topic-card-sta-eco-basics').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });

    // Start from a known-incomplete state in case an earlier run was interrupted.
    if ((await page.getByRole('button', { name: 'Completed', exact: true }).count()) === 1) {
      await page.getByRole('button', { name: 'Completed', exact: true }).click();
      await page.getByRole('button', { name: 'Mark as complete' }).waitFor({ timeout: 10000 });
    }

    await page.getByRole('button', { name: 'Mark as complete' }).click();
    await page.getByRole('button', { name: 'Completed', exact: true }).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'Close lesson' }).click();
    await page.waitForTimeout(400);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    await page.getByTestId('topic-card-sta-eco-basics').click();
    await page.getByTestId('lesson-drawer').waitFor({ timeout: 10000 });
    assert((await page.getByRole('button', { name: 'Completed', exact: true }).count()) === 1, 'progress did not persist after reload');

    await page.getByRole('button', { name: 'Completed', exact: true }).click();
    await page.getByRole('button', { name: 'Mark as complete' }).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'Close lesson' }).click();
  });

  await step('Learning Hub', 'Search with no matches shows empty message', async () => {
    await page.getByLabel('Search learning topics').fill('zzzznotopic');
    await page.waitForTimeout(500);
    assert((await bodyText()).includes('No topics match'), 'empty search message missing');
  });

  // -------------------------------------------------------------------------
  // 8. Question Bank
  // -------------------------------------------------------------------------
  await step('Question Bank', 'Clicking a question opens detail modal, Close works', async () => {
    currentPageLabel = '/question-bank';
    await goto('/question-bank');
    await page.waitForTimeout(900);
    const before = await bodyText();
    await page.getByText(/In SystemVerilog, what is the difference between logic and reg\?/).first().click();
    await page.getByRole('button', { name: 'Close question' }).waitFor({ timeout: 8000 });
    const after = await bodyText();
    assert(after !== before && /Explanation|synonymous 4-state/i.test(after), 'no detail opened');
    assert(after.includes('Explanation'), 'Explanation missing in modal');
    await page.getByRole('button', { name: 'Close question' }).click();
    await page.waitForTimeout(400);
    assert((await page.getByRole('button', { name: 'Close question' }).count()) === 0, 'modal did not close');
  });

  await step('Question Bank', 'Domain filter "STA" shows only STA questions', async () => {
    await page.getByRole('button', { name: 'STA', exact: true }).click();
    await page.waitForTimeout(500);
    const text = await bodyText();
    assert(text.includes('difference between setup and hold violations'), 'STA question not shown');
    assert(!text.includes('2-bit counter'), 'non-STA question still visible after STA filter');
  });

  await step('Question Bank', 'Difficulty filter "Beginner" filters questions', async () => {
    await goto('/question-bank');
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: 'Beginner', exact: true }).click();
    await page.waitForTimeout(500);
    const text = await bodyText();
    assert(text.includes('difference between logic and reg'), 'beginner question not shown');
    assert(!text.includes('UVM build_phase'), 'intermediate question shown under Beginner filter');
  });

  await step('Question Bank', 'Search box filters questions ("DFT")', async () => {
    await goto('/question-bank');
    await page.waitForTimeout(900);
    await page.getByPlaceholder(/Search questions/i).fill('DFT');
    await page.waitForTimeout(500);
    const text = await bodyText();
    assert(text.includes('scan chains'), 'DFT question not shown in search');
    assert(!/2-bit counter/i.test(text), 'unrelated question still shown in search');
  });

  await step('Question Bank', 'No results → "Clear Filters" restores all questions', async () => {
    await goto('/question-bank');
    await page.waitForTimeout(900);
    await page.getByPlaceholder(/Search questions/i).fill('zzzznotaquestion');
    await page.getByText('No questions found').waitFor({ timeout: 6000 });
    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await page.waitForTimeout(500);
    assert((await page.getByPlaceholder(/Search questions/i).inputValue()) === '', 'search not cleared');
    assert((await bodyText()).includes('2-bit counter'), 'questions not restored after Clear Filters');
  });

  await step('Question Bank', '"Practice in Mock Interview" navigates to /interviews', async () => {
    await page.getByText(/In SystemVerilog, what is the difference between logic and reg\?/).first().click();
    await page.getByRole('button', { name: /Practice in Mock Interview/i }).click();
    await waitPath('/interviews', 12000);
    await assertHealthyPage('Interview Preparation');
  });

  // -------------------------------------------------------------------------
  // 9. AI Assistant
  // -------------------------------------------------------------------------
  await step('AI Assistant', 'Level toggle highlights selected level', async () => {
    currentPageLabel = '/ai-assistant';
    await goto('/ai-assistant');
    await page.waitForTimeout(900);
    const btn = page.getByRole('button', { name: 'intermediate', exact: true }).first();
    await btn.click();
    const cls = (await btn.getAttribute('class')) || '';
    assert(cls.includes('bg-blue-500'), 'intermediate level not highlighted');
  });

  await step('AI Assistant', 'Sending a question returns a real answer (not "No response received" / Error)', async () => {
    await page.locator('[data-testid="chat-input"]').fill('What is a UVM sequencer?');
    await page.locator('[data-testid="chat-send"], button[aria-label="Send message"]').first().click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="chat-message"][data-role="assistant"]').length >= 2,
      null,
      { timeout: 60000 }
    );
    const replies = page.locator('[data-testid="chat-message"][data-role="assistant"]');
    const reply = (await replies.last().innerText()).trim();
    assert(reply.length > 20, `reply too short: "${reply}"`);
    assert(!/^No response received/i.test(reply), 'assistant returned "No response received"');
    assert(!/^Error:/i.test(reply), `assistant returned an error: ${reply.slice(0, 160)}`);
    return `reply length ${reply.length} chars`;
  });

  // -------------------------------------------------------------------------
  // 10. Roadmaps
  // -------------------------------------------------------------------------
  await step('Roadmaps', '"Generate New Roadmap" adds and activates a new roadmap', async () => {
    currentPageLabel = '/roadmaps';
    await goto('/roadmaps');
    await page.waitForTimeout(900);
    await assertHealthyPage('Adaptive Learning Roadmaps');
    assert(!(await bodyText()).includes('STA Engineer Roadmap'), 'STA template already present before generate');
    await page.getByRole('button', { name: /Generate New Roadmap/i }).click();
    await page.getByRole('status').filter({ hasText: 'Generated a new roadmap' }).waitFor({ timeout: 6000 });
    const text = await bodyText();
    assert(text.includes('STA Engineer Roadmap'), 'generated roadmap not shown');
    assert(text.includes('0% Complete'), 'new roadmap should start at 0%');
  });

  await step('Roadmaps', '"Start" moves a pending topic to In Progress', async () => {
    await page.getByRole('button', { name: 'Start', exact: true }).first().click();
    await page.getByRole('status').filter({ hasText: 'Started "Timing Paths & Slack"' }).waitFor({ timeout: 6000 });
    const text = await bodyText();
    assert(text.includes('In Progress'), 'topic not shown as In Progress');
  });

  await step('Roadmaps', '"Continue" completes an in-progress topic and updates progress', async () => {
    await page.getByRole('button', { name: 'Continue', exact: true }).first().click();
    await page.getByRole('status').filter({ hasText: 'Completed "Timing Paths & Slack"' }).waitFor({ timeout: 6000 });
    const text = await bodyText();
    assert(text.includes('20% Complete'), 'progress did not update to 20%');
  });

  await step('Roadmaps', '"Next Topic" starts the next pending topic', async () => {
    await page.getByRole('button', { name: /Next Topic/i }).click();
    await page.getByRole('status').filter({ hasText: 'Started "Setup/Hold Checks"' }).waitFor({ timeout: 6000 });
  });

  await step('Roadmaps', '"Regenerate Roadmap" resets the active roadmap', async () => {
    await page.getByRole('button', { name: /Regenerate Roadmap/i }).click();
    await page.getByRole('status').filter({ hasText: 'Roadmap regenerated' }).waitFor({ timeout: 6000 });
    assert((await bodyText()).includes('0% Complete'), 'progress not reset to 0%');
  });

  await step('Roadmaps', '"Flag for Review" shows feedback notice', async () => {
    await page.getByRole('button', { name: /Flag for Review/i }).click();
    await page.getByRole('status').filter({ hasText: 'Flagged "STA Engineer Roadmap"' }).waitFor({ timeout: 6000 });
  });

  await step('Roadmaps', 'Roadmap detail page /roadmaps/1 loads and "All Roadmaps" returns', async () => {
    currentPageLabel = '/roadmaps/1';
    await goto('/roadmaps/1');
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Beginner DV Engineer Roadmap');
    assert(text.includes('3 of 8 topics completed'), 'progress summary missing/wrong');
    await page.getByRole('button', { name: /All Roadmaps/i }).click();
    await waitPath('/roadmaps', 12000);
  });

  // -------------------------------------------------------------------------
  // 11. Certifications
  // -------------------------------------------------------------------------
  await step('Certifications', 'Page lists certifications and type filters work', async () => {
    currentPageLabel = '/certifications';
    await goto('/certifications');
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Design Verification Fundamentals');
    assert(text.includes('STA Mastery'), 'STA cert missing');
    await page.getByRole('button', { name: 'Interview', exact: true }).click();
    await page.waitForTimeout(400);
    const filtered = await bodyText();
    assert(filtered.includes('UVM Methodology Mastery'), 'interview cert missing after filter');
    assert(!filtered.includes('STA Mastery'), 'non-interview cert shown after filter');
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.waitForTimeout(400);
    assert((await bodyText()).includes('STA Mastery'), 'All filter did not restore certs');
  });

  await step('Certifications', '"Download" downloads a certificate file', async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.getByRole('button', { name: 'Download', exact: true }).first().click(),
    ]);
    const filename = download.suggestedFilename();
    assert(/siliconverse-certificate-\d+\.html/.test(filename), `unexpected filename: ${filename}`);
    await page.getByText(/Certificate ".*" downloaded\./).waitFor({ timeout: 6000 });
    return filename;
  });

  await step('Certifications', '"Verify" opens /certificates/verify/1 and back link returns', async () => {
    currentPageLabel = '/certificates/verify/1';
    await page.getByRole('button', { name: /Verify/i }).first().click();
    await waitPath('/certificates/verify/1', 15000);
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Verified Certificate');
    assert(text.includes('Design Verification Fundamentals'), 'certificate title missing on verify page');
    await page.getByRole('link', { name: /Back to Certifications/i }).click();
    await waitPath('/certifications', 12000);
  });

  await step('Certifications', '"Request Certification" opens modal; close works', async () => {
    await page.getByRole('button', { name: /Request Certification/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Request Certification' });
    await dialog.waitFor({ timeout: 6000 });
    const text = await dialog.innerText();
    assert(/Request a Certification/i.test(text), 'modal content missing');
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 6000 });
  });

  await step('Certifications', 'Modal "Take a Mock Interview" navigates to /interviews', async () => {
    await page.getByRole('button', { name: /Request Certification/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Request Certification' });
    await dialog.waitFor({ timeout: 6000 });
    await dialog.getByRole('button', { name: /Take a Mock Interview/i }).click();
    await waitPath('/interviews', 12000);
  });

  // -------------------------------------------------------------------------
  // 12. Analytics
  // -------------------------------------------------------------------------
  await step('Analytics', 'Page loads with Skill Radar and stats', async () => {
    currentPageLabel = '/analytics';
    await goto('/analytics');
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Progress Analytics');
    assert(text.includes('Skill Radar'), 'Skill Radar missing');
    assert(text.includes('Weak Areas'), 'Weak Areas missing');
  });

  await step('Analytics', '"Get AI Recommendations" adds a fresh recommendation', async () => {
    await page.getByRole('button', { name: /Get AI Recommendations/i }).click();
    await page.getByRole('status').filter({ hasText: 'Fresh AI recommendations' }).waitFor({ timeout: 10000 });
    const text = await bodyText();
    assert(text.includes('Focus on Formal Verification'), 'new recommendation not shown');
  });

  await step('Analytics', '"Export Report" downloads a CSV report', async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.getByRole('button', { name: /Export Report/i }).click(),
    ]);
    const filename = download.suggestedFilename();
    assert(filename === 'siliconverse-analytics-report.csv', `unexpected filename: ${filename}`);
    await page.getByRole('status').filter({ hasText: 'exported as CSV' }).waitFor({ timeout: 6000 });
    return filename;
  });

  // -------------------------------------------------------------------------
  // 13. Layout Playground
  // -------------------------------------------------------------------------
  await step('Layout Playground', 'Page loads with Physical Design heading', async () => {
    currentPageLabel = '/layout';
    await goto('/layout');
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Physical Design');
    assert(text.includes('Floorplanning'), 'topic cards missing');
  });

  await step('Layout Playground', '"New Layout Project" creates a new project', async () => {
    await page.getByRole('button', { name: /New Layout Project/i }).click();
    await page.getByRole('status').filter({ hasText: 'Created "Layout Project 3"' }).waitFor({ timeout: 6000 });
    const text = await bodyText();
    assert(text.includes('Layout Project 3'), 'new project not listed');
  });

  await step('Layout Playground', '"View DRC Errors" toggles DRC error panel', async () => {
    await page.getByRole('button', { name: /View DRC Errors/i }).click();
    await page.getByText('DRC Errors (4)').waitFor({ timeout: 6000 });
    const text = await bodyText();
    assert(text.includes('M1.SPACE.1'), 'DRC rule entries missing');
    await page.getByRole('button', { name: /Hide DRC Errors/i }).click();
    await page.getByText('DRC Errors (4)').waitFor({ state: 'hidden', timeout: 6000 });
  });

  // -------------------------------------------------------------------------
  // 14. Resume & Job Readiness
  // -------------------------------------------------------------------------
  await step('Resume', 'Page loads with ATS scores', async () => {
    currentPageLabel = '/resume';
    await goto('/resume');
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('ATS Score');
    assert(text.includes('Missing Skills'), 'Missing Skills section missing');
    assert(text.includes('Strong Areas'), 'Strong Areas section missing');
  });

  await step('Resume', '"View Sample ATS Report" toggles the sample report', async () => {
    const sampleHeading = page.getByRole('heading', { name: 'Sample ATS Report', exact: true });
    await page.getByRole('button', { name: /View Sample ATS Report/i }).click();
    await sampleHeading.waitFor({ timeout: 6000 });
    const text = await bodyText();
    assert(text.includes('Top fix:'), 'sample report content missing');
    await page.getByRole('button', { name: /Hide Sample ATS Report/i }).click();
    await sampleHeading.waitFor({ state: 'hidden', timeout: 6000 });
  });

  await step('Resume', 'Uploading a resume file runs analysis', async () => {
    const tmpFile = path.join(os.tmpdir(), `sv-e2e-resume-${Date.now()}.txt`);
    fs.writeFileSync(tmpFile, 'E2E Test User — Design Verification Engineer. SystemVerilog, UVM, SVA, Python.');
    try {
      const fileName = path.basename(tmpFile);
      await page.locator('input[type="file"]').setInputFiles(tmpFile);
      await page.getByRole('status').filter({ hasText: `Analyzed "${fileName}"` }).waitFor({ timeout: 10000 });
      const text = await bodyText();
      assert(text.includes('Last uploaded:'), 'Last uploaded label missing');
      assert(text.includes(fileName), 'uploaded file name not shown');
    } finally {
      try {
        fs.unlinkSync(tmpFile);
      } catch {}
    }
  });

  // -------------------------------------------------------------------------
  // 15. Community
  // -------------------------------------------------------------------------
  await step('Community', 'Post-type filter "Question" filters posts', async () => {
    currentPageLabel = '/community';
    await goto('/community');
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: 'Question', exact: true }).click();
    await page.waitForTimeout(400);
    const text = await bodyText();
    assert(text.includes('How does UVM RAL backdoor access work?'), 'question post missing after filter');
    assert(!text.includes('STA Setup/Hold Cheat Sheet'), 'non-question post still shown after filter');
  });

  await step('Community', 'Search box filters posts ("UVM")', async () => {
    await page.getByRole('button', { name: 'All Posts', exact: true }).click();
    await page.waitForTimeout(300);
    await page.getByPlaceholder(/Search posts/i).fill('UVM');
    await page.waitForTimeout(500);
    const text = await bodyText();
    assert(text.includes('How does UVM RAL backdoor access work?'), 'UVM post not shown in search');
    assert(!text.includes('STA Setup/Hold Cheat Sheet'), 'unrelated post shown in search');
  });

  await step('Community', 'No results → "Clear Filters" restores all posts', async () => {
    await page.getByPlaceholder(/Search posts/i).fill('zzzzzznopost');
    await page.getByText('No posts found').waitFor({ timeout: 6000 });
    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await page.waitForTimeout(500);
    assert((await page.getByPlaceholder(/Search posts/i).inputValue()) === '', 'search not cleared');
    const text = await bodyText();
    assert(text.includes('STA Setup/Hold Cheat Sheet'), 'posts not restored after Clear Filters');
    assert(text.includes('Re: CDC Synchronizer Design'), 'posts not restored after Clear Filters');
  });

  await step('Community', 'Upvote toggles and updates reputation score', async () => {
    const upBtn = page.getByRole('button', { name: /^Upvote How does UVM RAL/ });
    const before = await upBtn.innerText();
    assert(before.includes('24'), `expected initial score 24, got "${before}"`);
    await upBtn.click();
    await page.waitForTimeout(300);
    assert((await upBtn.getAttribute('aria-pressed')) === 'true', 'upvote not pressed');
    assert((await upBtn.innerText()).includes('25'), 'score did not increment to 25');
    await upBtn.click();
    await page.waitForTimeout(300);
    assert((await upBtn.getAttribute('aria-pressed')) === 'false', 'upvote not toggled off');
    assert((await upBtn.innerText()).includes('24'), 'score did not decrement back to 24');
  });

  await step('Community', 'Bookmark toggles and shows notice', async () => {
    const bm = page.getByRole('button', { name: /^Bookmark How does UVM RAL/ });
    await bm.click();
    await page.getByRole('status').filter({ hasText: 'Post saved to your bookmarks.' }).waitFor({ timeout: 6000 });
    assert((await bm.getAttribute('aria-pressed')) === 'true', 'bookmark not pressed');
    assert((await bm.innerText()).includes('Saved'), 'bookmark label not updated');
  });

  await step('Community', 'Posting a comment increments comment count', async () => {
    await page.getByRole('button', { name: /^Comment on How does UVM RAL/ }).click();
    const commentInput = page.getByLabel('Comment text for How does UVM RAL backdoor access work?');
    await commentInput.waitFor({ timeout: 6000 });
    await commentInput.fill('Great question — the RAL backdoor uses HDL paths directly.');
    await page.getByRole('button', { name: 'Post Comment', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Comment posted.' }).waitFor({ timeout: 6000 });
    assert((await bodyText()).includes('9 comments'), 'comment count did not increment to 9');
  });

  // -------------------------------------------------------------------------
  // 16. Interviews (create → answer → results → actions)
  // -------------------------------------------------------------------------
  await step('Interviews', 'Create MCQ interview (2 questions) navigates to session page', async () => {
    currentPageLabel = '/interviews';
    await goto('/interviews');
    await page.waitForTimeout(900);
    await page.locator('select').nth(3).selectOption('mcq');
    await page.locator('input[type="number"]').fill('2');
    await page.getByRole('button', { name: 'Start Interview' }).click();
    await page.waitForURL(/\/interviews\/[a-z0-9_-]{5,}/i, { timeout: 30000 });
    await page.waitForTimeout(900);
    const text = await assertHealthyPage('Mock Interview');
    assert(text.includes('Question 1 of 2'), 'question counter not shown');
    return page.url().replace(BASE, '');
  });

  await step('Interviews', 'MCQ question shows options; submitting without selection shows validation error', async () => {
    assert((await page.getByRole('radio').count()) >= 2, 'MCQ option buttons not rendered');
    await page.getByRole('button', { name: /Submit Answer/i }).click();
    await page.getByText('Please select an option before submitting.').waitFor({ timeout: 6000 });
  });

  await step('Interviews', 'Answering MCQ 1 advances to question 2', async () => {
    await page.getByRole('radio').nth(1).click();
    assert((await page.getByRole('radio').nth(1).getAttribute('aria-checked')) === 'true', 'option not selected');
    await page.getByRole('button', { name: /Submit Answer/i }).click();
    await page.getByText('Question 2 of 2').waitFor({ timeout: 15000 });
  });

  await step('Interviews', 'Answering final question shows Interview Results with scores and metrics', async () => {
    await page.getByRole('radio').nth(1).click();
    await page.getByRole('button', { name: /Submit & Finish/i }).click();
    await page.getByText('Interview Results').first().waitFor({ timeout: 25000 });
    const text = await assertHealthyPage('Interview completed');
    for (const label of ['Technical Accuracy', 'Completeness', 'Confidence', 'Communication', 'Question Review']) {
      assert(text.includes(label), `${label} missing on results page`);
    }
    const score = parseInt((await page.locator('div.text-6xl').first().innerText()).replace(/[^0-9]/g, ''), 10);
    assert(!Number.isNaN(score) && score > 0, `expected non-zero total score, got "${score}"`);
    assert(text.includes('Take Another Interview'), 'Take Another Interview button missing');
    assert(text.includes('View Roadmap'), 'View Roadmap button missing');
    return `score ${score}/100`;
  });

  await step('Interviews', '"Take Another Interview" returns to /interviews', async () => {
    currentPageLabel = '/interviews/results';
    await page.getByRole('button', { name: /Take Another Interview/i }).click();
    await waitPath('/interviews', 12000);
    await assertHealthyPage('Interview Preparation');
  });

  await step('Interviews', 'Create descriptive interview (1 question), answer with text, reach results', async () => {
    currentPageLabel = '/interviews';
    await page.waitForTimeout(600);
    await page.locator('select').nth(3).selectOption('descriptive');
    await page.locator('input[type="number"]').fill('1');
    await page.getByRole('button', { name: 'Start Interview' }).click();
    await page.waitForURL(/\/interviews\/[a-z0-9_-]{5,}/i, { timeout: 30000 });
    await page.getByText('Question 1 of 1').waitFor({ timeout: 15000 });
    const textarea = page.locator('#interview-answer');
    await textarea.waitFor({ timeout: 8000 });
    await textarea.fill(
      'Assertions check design behavior against specifications at runtime, catching protocol and timing violations early in simulation and formal verification.'
    );
    await page.getByRole('button', { name: /Submit & Finish/i }).click();
    await page.getByText('Interview Results').first().waitFor({ timeout: 25000 });
    const text = await assertHealthyPage('Interview completed');
    const score = parseInt((await page.locator('div.text-6xl').first().innerText()).replace(/[^0-9]/g, ''), 10);
    assert(!Number.isNaN(score) && score > 0, `expected non-zero score for descriptive answer, got "${score}"`);
    return `score ${score}/100`;
  });

  await step('Interviews', 'GET /api/interviews returns created interviews (DB persistence)', async () => {
    const api = await page.evaluate(async () => {
      const r = await fetch('/api/interviews');
      return { status: r.status, json: await r.json() };
    });
    assert(api.status === 200 && api.json.success === true, `API failed: ${api.status}`);
    assert(Array.isArray(api.json.data), 'API data is not an array');
    assert(api.json.data.length >= 2, `expected >= 2 interviews, got ${api.json.data.length}`);
    const completed = api.json.data.filter((i) => i.status === 'completed');
    assert(completed.length >= 2, 'completed interviews not persisted with status completed');
    return `${api.json.data.length} interviews stored`;
  });

  await step('Interviews', '"View Roadmap" navigates to /roadmaps', async () => {
    currentPageLabel = '/interviews/results';
    await page.getByRole('button', { name: /View Roadmap/i }).click();
    await waitPath('/roadmaps', 12000);
    await assertHealthyPage('Adaptive Learning Roadmaps');
  });

  // -------------------------------------------------------------------------
  // 17. Settings — profile save + password change
  // -------------------------------------------------------------------------
  await step('Settings', 'Profile form loads current user from DB', async () => {
    currentPageLabel = '/settings';
    await goto('/settings');
    await page.waitForFunction(
      () => {
        const el = document.querySelector('#settings-name');
        return el && el.value && el.value.length > 0;
      },
      null,
      { timeout: 15000 }
    );
    assert((await page.locator('#settings-name').inputValue()) === TEST_USER.name, 'name mismatch');
    assert((await page.locator('#settings-email').inputValue()) === TEST_USER.email, 'email mismatch');
  });

  await step('Settings', 'Save Profile shows success feedback and persists after reload', async () => {
    await page.locator('#settings-company').fill('E2E Corp');
    await page.locator('#settings-job').fill('DV Engineer');
    await page.locator('#settings-bio').fill('Passionate about VLSI verification.');
    await page.getByRole('button', { name: /Save Profile/i }).click();
    await page.getByText('Profile saved successfully.').waitFor({ timeout: 10000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const el = document.querySelector('#settings-name');
        return el && el.value && el.value.length > 0;
      },
      null,
      { timeout: 15000 }
    );
    assert((await page.locator('#settings-company').inputValue()) === 'E2E Corp', 'company not persisted');
    assert((await page.locator('#settings-job').inputValue()) === 'DV Engineer', 'job title not persisted');
    assert((await page.locator('#settings-bio').inputValue()) === 'Passionate about VLSI verification.', 'bio not persisted');
  });

  await step('Settings', 'Password change rejects wrong current password', async () => {
    await page.locator('#current-password').fill('WrongPass999');
    await page.locator('#new-password').fill(TEST_USER.newPassword);
    await page.locator('#confirm-password').fill(TEST_USER.newPassword);
    await page.getByRole('button', { name: /Change Password/i }).click();
    await page.getByText('Current password is incorrect').waitFor({ timeout: 10000 });
  });

  await step('Settings', 'Password change succeeds with correct current password', async () => {
    await page.locator('#current-password').fill(TEST_USER.password);
    await page.locator('#new-password').fill(TEST_USER.newPassword);
    await page.locator('#confirm-password').fill(TEST_USER.newPassword);
    await page.getByRole('button', { name: /Change Password/i }).click();
    await page.getByText('Password changed successfully.').waitFor({ timeout: 15000 });
  });

  // -------------------------------------------------------------------------
  // 18. Auth re-verification after password change
  // -------------------------------------------------------------------------
  await step('Auth', 'Sign out, old password rejected, new password signs in', async () => {
    currentPageLabel = '/settings (sign out)';
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL(/\/auth/, { timeout: 20000 });
    await fillAuth(TEST_USER.email, TEST_USER.password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.locator('form [role="alert"]').waitFor({ timeout: 20000 });
    assert(/invalid email or password/i.test(await page.locator('form [role="alert"]').innerText()), 'old password was not rejected');
    await fillAuth(TEST_USER.email, TEST_USER.newPassword);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 30000 });
    await page.waitForTimeout(1200);
    assert((await bodyText()).includes(TEST_USER.name), 'user not shown after signing in with new password');
    currentPageLabel = '/dashboard';
  });

  // -------------------------------------------------------------------------
  // 19. Mobile navigation
  // -------------------------------------------------------------------------
  await step('Mobile nav', 'Hamburger opens sidebar and link navigates', async () => {
    currentPageLabel = 'mobile';
    await page.setViewportSize({ width: 390, height: 844 });
    await goto('/dashboard');
    await page.waitForTimeout(1000);
    // Scope to the Navigation drawer: Learning Hub also renders its own <aside>
    // for the desktop domain list (hidden on mobile but present in the DOM).
    const sidebar = page.locator('aside:has(button[aria-label="Close navigation menu"])');
    const closedBox = await sidebar.boundingBox();
    assert(!closedBox || closedBox.x < 0, `sidebar should start off-screen (x=${closedBox && closedBox.x})`);
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.waitForTimeout(600);
    const box = await sidebar.boundingBox();
    assert(box && box.x >= 0, `sidebar not visible after opening (x=${box && box.x})`);
    await sidebar.locator('a[href="/learning-hub"]').click();
    await waitPath('/learning-hub', 15000);
    await page.waitForTimeout(600);
    const afterBox = await sidebar.boundingBox();
    assert(!afterBox || afterBox.x < 0, 'sidebar did not close after navigating');
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  // -------------------------------------------------------------------------
  // 20. Diagnostics
  // -------------------------------------------------------------------------
  const relevantConsole = consoleErrors.filter((e) => !/Download the React DevTools|Hydration failed/i.test(e));
  record(
    'Diagnostics',
    'No console errors across visited pages',
    relevantConsole.length === 0 ? 'PASS' : 'FAIL',
    relevantConsole.slice(0, 5).join(' | ') || 'clean'
  );
  record(
    'Diagnostics',
    'No uncaught page errors across visited pages',
    pageErrors.length === 0 ? 'PASS' : 'FAIL',
    pageErrors.slice(0, 5).join(' | ') || 'clean'
  );
  record(
    'Diagnostics',
    'No unexpected browser alert dialogs',
    dialogs.length === 0 ? 'PASS' : 'FAIL',
    dialogs.slice(0, 5).join(' | ') || 'none'
  );

  await browser.close();

  // -------------------------------------------------------------------------
  // Report
  // -------------------------------------------------------------------------
  const pass = results.filter((r) => r.status === 'PASS').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  const lines = [];
  lines.push('# SiliconVerse AI — E2E Test Report');
  lines.push('');
  lines.push(`- **Target:** ${BASE}`);
  lines.push(`- **Run at:** ${new Date().toISOString()}`);
  lines.push(`- **Test account:** ${TEST_USER.email}`);
  lines.push(`- **Result:** ${pass} passed, ${fail} failed, ${results.length} total`);
  lines.push('');
  lines.push('| # | Area | Test | Result | Detail |');
  lines.push('|---|------|------|--------|--------|');
  results.forEach((r, i) => {
    lines.push(
      `| ${i + 1} | ${r.group} | ${r.name.replace(/\|/g, '\\|')} | ${r.status === 'PASS' ? '✅ PASS' : r.status === 'FAIL' ? '❌ FAIL' : '⏭️ SKIP'} | ${String(r.detail)
        .replace(/\|/g, '\\|')
        .replace(/\n/g, ' ')
        .slice(0, 180)} |`
    );
  });
  lines.push('');
  if (relevantConsole.length) {
    lines.push('## Console errors');
    relevantConsole.slice(0, 20).forEach((e) => lines.push(`- ${e}`));
    lines.push('');
  }
  if (pageErrors.length) {
    lines.push('## Page errors');
    pageErrors.slice(0, 20).forEach((e) => lines.push(`- ${e}`));
    lines.push('');
  }
  fs.writeFileSync(REPORT, lines.join('\n'));
  console.log(`\nSummary: ${pass} passed, ${fail} failed, ${results.length} total. Report: ${REPORT}`);
  process.exitCode = fail > 0 ? 1 : 0;
}

main().catch(async (err) => {
  console.error('E2E suite crashed:', err);
  if (browser) await browser.close().catch(() => {});
  process.exit(1);
});
