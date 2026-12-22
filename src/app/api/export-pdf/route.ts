import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { execSync } from 'child_process';
import type { PrePayment } from '@/types/loan';
import { parseLoanPayload, parsePrePayment } from '@/utils/validation';
import { generateSummary } from '@/utils/summary';
import { calculateAmortization } from '@/utils/amortization';
import { buildReportHtml } from './template';

export const maxDuration = 30;

const getLocalChromePath = (): string | null => {
  const paths: Record<string, string[]> = {
    darwin: [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ],
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'],
    win32: [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ],
  };

  for (const p of paths[process.platform] || []) {
    try {
      execSync(`test -f "${p}"`, { stdio: 'ignore' });
      return p;
    } catch {
      // not found, try next
    }
  }
  return null;
};

export const POST = async (request: Request) => {
  let browser;
  try {
    const body: unknown = await request.json();
    // Everything rendered into the PDF comes from here: strictly typed, dates YYYY-MM-DD.
    const parsed = parseLoanPayload(body);
    const rawPlanned = (body as { plannedPrePayments?: unknown }).plannedPrePayments ?? [];
    const plannedPrePayments = Array.isArray(rawPlanned)
      ? rawPlanned.slice(0, 500).map(parsePrePayment)
      : [null];
    if (parsed.error !== null || plannedPrePayments.some((p) => p === null)) {
      return new Response(JSON.stringify({ error: parsed.error ?? 'Invalid pre-payment' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const { loan, prePayments, rateChanges } = parsed.data;
    const planned = plannedPrePayments as PrePayment[];

    const summary = generateSummary(loan, prePayments, rateChanges);
    const isSimulated = planned.length > 0;
    const activeResult = isSimulated
      ? calculateAmortization(loan, [...prePayments, ...planned], rateChanges)
      : summary.withPrePayments;

    const html = buildReportHtml({
      loan,
      summary,
      prePayments,
      rateChanges,
      activeResult,
      isSimulated,
    });

    const isLocal = process.env.NODE_ENV === 'development';
    const localChrome = isLocal ? getLocalChromePath() : null;

    browser = await puppeteer.launch({
      args: isLocal ? ['--no-sandbox', '--disable-setuid-sandbox'] : chromium.args,
      executablePath: localChrome || (await chromium.executablePath()),
      headless: true,
    });

    const page = await browser.newPage();
    // A4 = 210mm wide, minus 10mm left + 10mm right = 190mm printable ≈ 718px at 96dpi
    await page.setViewport({ width: 718, height: 1024 });
    // Defence in depth: the report is static HTML with inline styles, so the page
    // needs no scripts and no network. Block both.
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.url().startsWith('data:') || req.url() === 'about:blank') req.continue();
      else req.abort();
    });
    await page.setContent(html, { waitUntil: 'load' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' },
    });

    await browser.close();
    browser = undefined;

    return new Response(Buffer.from(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="loan-report-${new Date().toISOString().split('T')[0]}.pdf"`,
      },
    });
  } catch (err) {
    if (browser) await browser.close();
    console.error('PDF generation failed:', err);
    return new Response(JSON.stringify({ error: 'Failed to generate PDF' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
