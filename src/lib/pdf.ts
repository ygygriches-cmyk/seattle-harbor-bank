import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { formatMoney } from './format';
import type { SerializedTransaction } from './ledger';

const NAVY = rgb(0.039, 0.133, 0.259);
const GOLD = rgb(0.72, 0.545, 0.18);
const SLATE = rgb(0.28, 0.33, 0.42);
const LIGHT = rgb(0.96, 0.97, 0.99);

function ascii(text: string | null | undefined, max = 80): string {
  if (!text) return '';
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '?')
    .slice(0, max);
}

/** Strip sandbox / simulated wording from transaction descriptions for display. */
export function cleanDisplayDescription(desc: string | null | undefined): string {
  if (!desc) return '';
  return desc
    .replace(/^\[SANDBOX\]\s*/i, '')
    .replace(/^\[SIMULATED\]\s*/i, '')
    .replace(/^Simulated\s+/i, '')
    .replace(/;?\s*not real funds\s*/i, '')
    .replace(/\s*Sandbox\s*$/i, '')
    // Fix non-ASCII dashes that become "?" after ascii()
    .replace(/\s*\?\s*/g, ' - ')
    .replace(/\s*[—–]\s*/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Turn internal sim provider refs into a bank-style reference. */
export function cleanProviderReference(
  ref: string | null | undefined,
  fallbackId?: string | null,
): string | null {
  if (!ref) return null;
  if (/sim_|sandbox|owner_sim/i.test(ref)) {
    const hex =
      ref.replace(/[^a-z0-9]/gi, '').slice(-16).toUpperCase() ||
      (fallbackId || 'REF').replace(/[^a-z0-9]/gi, '').slice(-12).toUpperCase();
    return `SHB-${hex}`;
  }
  return ref;
}

function simpleMoney(cents: string, currency = 'USD'): string {
  const value = BigInt(cents);
  const abs = value < 0n ? -value : value;
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = (abs % 100n).toString().padStart(2, '0');
  const symbol = currency === 'USD' ? '$' : currency;
  return `${value < 0n ? '-' : ''}${symbol}${whole}.${frac}`;
}

export async function buildStatementPdf(input: {
  holderName: string;
  accountName: string;
  accountNumber: string;
  currency: string;
  from: string;
  to: string;
  openingBalanceCents: string;
  closingBalanceCents: string;
  totalDebitsCents: string;
  totalCreditsCents: string;
  reconciled: boolean;
  isSandbox: boolean;
  transactions: Array<{
    date: string;
    description: string;
    reference: string;
    debitCents: string;
    creditCents: string;
    runningBalanceCents: string;
  }>;
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = [];

  const createPage = (pageNumber: number) => {
    const page = pdf.addPage([612, 792]);
    pages.push(page);
    page.drawRectangle({ x: 0, y: 720, width: 612, height: 72, color: NAVY });
    page.drawRectangle({ x: 0, y: 716, width: 612, height: 4, color: GOLD });
    page.drawText('SEATTLE HARBOR BANK', { x: 36, y: 758, size: 14, font: bold, color: rgb(1, 1, 1) });
    page.drawText('Official account statement', { x: 36, y: 738, size: 9, font: regular, color: rgb(0.88, 0.91, 0.96) });
    page.drawText(`Page ${pageNumber}`, { x: 540, y: 748, size: 8, font: regular, color: rgb(1, 1, 1) });
    return page;
  };

  let page = createPage(1);
  const infoTop = 692;
  page.drawText(ascii(input.holderName, 48), { x: 36, y: infoTop, size: 11, font: bold, color: NAVY });
  page.drawText(ascii(`${input.accountName}  |  Account ${input.accountNumber}  |  ${input.currency}`), {
    x: 36,
    y: infoTop - 18,
    size: 9,
    font: regular,
    color: SLATE,
  });
  page.drawText(`Period: ${ascii(input.from, 12)} to ${ascii(input.to, 12)}   |   Reconciled: ${input.reconciled ? 'YES' : 'NO'}`, {
    x: 36,
    y: infoTop - 34,
    size: 9,
    font: regular,
    color: SLATE,
  });

  const summaryY = infoTop - 66;
  page.drawRectangle({ x: 36, y: summaryY, width: 540, height: 36, color: LIGHT });
  page.drawText(`Opening: ${simpleMoney(input.openingBalanceCents, input.currency)}`, { x: 44, y: summaryY + 21, size: 8.5, font: bold, color: NAVY });
  page.drawText(`Credits: ${simpleMoney(input.totalCreditsCents, input.currency)}`, { x: 180, y: summaryY + 21, size: 8.5, font: bold, color: NAVY });
  page.drawText(`Debits: ${simpleMoney(input.totalDebitsCents, input.currency)}`, { x: 312, y: summaryY + 21, size: 8.5, font: bold, color: NAVY });
  page.drawText(`Closing: ${simpleMoney(input.closingBalanceCents, input.currency)}`, { x: 430, y: summaryY + 21, size: 8.5, font: bold, color: NAVY });
  page.drawText(`Opening: ${simpleMoney(input.openingBalanceCents, input.currency)}   Closing: ${simpleMoney(input.closingBalanceCents, input.currency)}`, {
    x: 44,
    y: summaryY + 7,
    size: 7,
    font: regular,
    color: SLATE,
  });

  let y = summaryY - 22;
  const drawHeader = () => {
    if (y < 90) {
      page = createPage(pages.length + 1);
      y = 682;
    }
    page.drawRectangle({ x: 36, y: y - 5, width: 540, height: 22, color: NAVY });
    const labels = ['Date', 'Description', 'Reference', 'Debit', 'Credit', 'Balance'];
    const xs = [41, 103, 245, 340, 413, 492];
    labels.forEach((label, i) => page.drawText(label, { x: xs[i], y, size: 7.5, font: bold, color: rgb(1, 1, 1) }));
    y -= 22;
  };
  drawHeader();

  for (const row of input.transactions) {
    if (y < 60) {
      page = createPage(pages.length + 1);
      y = 682;
      drawHeader();
    }
    const dateText = new Date(row.date).toISOString().slice(0, 10);
    page.drawText(dateText, { x: 41, y, size: 7, font: regular, color: SLATE });
    page.drawText(ascii(cleanDisplayDescription(row.description), 24), { x: 103, y, size: 7, font: regular, color: NAVY });
    page.drawText(ascii(row.reference, 20), { x: 245, y, size: 6.8, font: regular, color: SLATE });
    if (row.debitCents !== '0') {
      const val = simpleMoney(row.debitCents, input.currency).replace('$', '');
      page.drawText(val, { x: 405 - regular.widthOfTextAtSize(val, 7), y, size: 7, font: regular, color: NAVY });
    }
    if (row.creditCents !== '0') {
      const val = simpleMoney(row.creditCents, input.currency).replace('$', '');
      page.drawText(val, { x: 482 - regular.widthOfTextAtSize(val, 7), y, size: 7, font: regular, color: NAVY });
    }
    const bal = simpleMoney(row.runningBalanceCents, input.currency).replace('$', '');
    page.drawText(bal, { x: 574 - regular.widthOfTextAtSize(bal, 7), y, size: 7, font: bold, color: NAVY });
    y -= 18;
  }

  page.drawText('Generated by Seattle Harbor Bank. Please retain for your records.', {
    x: 36,
    y: 28,
    size: 7.5,
    font: regular,
    color: SLATE,
  });

  return pdf.save();
}

export async function buildReceiptPdf(tx: SerializedTransaction): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 0, y: 706, width: 612, height: 86, color: NAVY });
  page.drawRectangle({ x: 0, y: 701, width: 612, height: 5, color: GOLD });
  page.drawText('SEATTLE HARBOR BANK', { x: 48, y: 752, size: 18, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Transaction Receipt', { x: 48, y: 728, size: 11, font: regular, color: rgb(0.9, 0.93, 0.98) });

  let y = 660;

  const statusLabel = `Status: ${tx.status}`;
  page.drawText(statusLabel, { x: 48, y, size: 14, font: bold, color: NAVY });
  y -= 24;
  page.drawText(simpleMoney(tx.debitCents !== '0' ? `-${tx.debitCents}` : tx.creditCents, tx.currency), {
    x: 48,
    y,
    size: 26,
    font: bold,
    color: NAVY,
  });
  y -= 32;

  const displayDescription = cleanDisplayDescription(tx.description);
  const displayProviderRef = cleanProviderReference(tx.providerReference, tx.transactionId || tx.id);

  const fields: Array<[string, string]> = [
    ['Transaction ID', tx.transactionId],
    ['Entry ID', tx.id],
    ['Reference number', tx.reference],
    ['Description', displayDescription],
    ['Transaction type', `${tx.kind} (${tx.direction})`],
    ['Debit amount', simpleMoney(tx.debitCents, tx.currency)],
    ['Credit amount', simpleMoney(tx.creditCents, tx.currency)],
    ['Running balance', simpleMoney(tx.runningBalanceCents, tx.currency)],
    ['Date', new Date(tx.postedAt).toISOString().slice(0, 10)],
    ['Time (UTC)', new Date(tx.postedAt).toISOString().slice(11, 19)],
    ['Status', tx.status],
    ...(tx.accountNumber
      ? ([
          ['Account name', tx.accountName || '—'],
          ['Full account number', tx.accountNumber],
        ] as Array<[string, string]>)
      : []),
    ...(displayProviderRef
      ? ([['Provider reference', displayProviderRef]] as Array<[string, string]>)
      : []),
  ];

  for (const [label, value] of fields) {
    page.drawText(label, { x: 48, y, size: 9.5, font: regular, color: SLATE });
    const text = ascii(value, 68);
    page.drawText(text, { x: 210, y, size: 9.5, font: bold, color: NAVY });
    page.drawLine({ start: { x: 48, y: y - 9 }, end: { x: 564, y: y - 9 }, thickness: 0.5, color: rgb(0.88, 0.9, 0.94) });
    y -= 30;
  }

  page.drawText('Please keep this receipt for your records.', {
    x: 48,
    y: 50,
    size: 8,
    font: regular,
    color: SLATE,
  });

  return pdf.save();
}

export function toCsv(rows: Array<Array<string | number | bigint | null | undefined>>): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let value = cell === null || cell === undefined ? '' : String(cell);
          if (/^[=+@]/.test(value) || /^-(?!\d+(\.\d+)?$)/.test(value)) value = `'${value}`;
          if (/[",\r\n]/.test(value)) value = `"${value.replace(/"/g, '""')}"`;
          return value;
        })
        .join(','),
    )
    .join('\r\n');
}

export function displayMoney(cents: string, currency = 'USD'): string {
  return formatMoney(cents, currency, 'en');
}
