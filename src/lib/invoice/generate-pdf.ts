import {
  PDFDocument,
  PDFFont,
  PDFPage,
  PageSizes,
  StandardFonts,
  degrees,
  rgb,
} from "pdf-lib";
import { buildInvoiceViewModel } from "@/lib/invoice/invoice-model";
import type { OrderRecord, RestaurantSettings } from "@/types/restaurant";

const PAGE_WIDTH = PageSizes.A4[0]; // 595.28
const PAGE_HEIGHT = PageSizes.A4[1]; // 841.89
const MARGIN = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const FOOTER_GUARD_Y = 64;

const COL = {
  itemX: MARGIN + 8,
  itemWidth: 266,
  qtyRight: MARGIN + 340,
  unitRight: MARGIN + 422,
  totalRight: PAGE_WIDTH - MARGIN - 8,
} as const;

const COLOR = {
  ink: rgb(0.07, 0.07, 0.07),
  secondary: rgb(0.28, 0.28, 0.28),
  muted: rgb(0.46, 0.46, 0.46),
  border: rgb(0.88, 0.88, 0.88),
  borderDark: rgb(0.12, 0.12, 0.12),
  tint: rgb(0.98, 0.98, 0.98),
  white: rgb(1, 1, 1),
  red: rgb(0.843, 0.098, 0.196), // #D71932
  gold: rgb(0.722, 0.525, 0.176), // #B8862D
  paidBg: rgb(0.925, 0.992, 0.961),
  paidBorder: rgb(0.655, 0.953, 0.816),
  paidText: rgb(0.024, 0.373, 0.275),
  pendingBg: rgb(1, 0.984, 0.922),
  pendingBorder: rgb(0.992, 0.902, 0.541),
  pendingText: rgb(0.573, 0.251, 0.055),
  failBg: rgb(0.996, 0.949, 0.949),
  failBorder: rgb(0.996, 0.792, 0.792),
  failText: rgb(0.6, 0.106, 0.106),
};

function sanitizePdfText(value: string): string {
  return value
    .replace(/\u20B9/g, "Rs.")
    .replace(/\u2022/g, "|")
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00D7/g, "x")
    .replace(/[^\x20-\x7e]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeFilename(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "_");
}

function formatNumberIn(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return safe.toLocaleString("en-IN");
}

function wrapText(
  text: string,
  maxWidth: number,
  font: PDFFont,
  size: number
): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  const pushHardWrapped = (token: string) => {
    let chunk = "";
    for (const ch of token) {
      const next = chunk + ch;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        chunk = next;
      } else {
        if (chunk) lines.push(chunk);
        chunk = ch;
      }
    }
    if (chunk) current = chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = "";
      }
      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        current = word;
      } else {
        pushHardWrapped(word);
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRupeeGlyph(
  page: PDFPage,
  x: number,
  baselineY: number,
  size: number,
  color: ReturnType<typeof rgb>,
  isBold = false
): number {
  const h = size * 0.7;
  const w = h * 0.62;
  const thickness = isBold ? size * 0.092 : size * 0.072;

  // Top and middle horizontal bars
  page.drawLine({
    start: { x, y: baselineY + h },
    end: { x: x + w, y: baselineY + h },
    thickness,
    color,
  });
  page.drawLine({
    start: { x, y: baselineY + h * 0.69 },
    end: { x: x + w, y: baselineY + h * 0.69 },
    thickness,
    color,
  });

  // Curved upper-right bowl returning to middle-left + diagonal tail down-right
  const pts: Array<[number, number]> = [
    [w * 0.25, h],
    [w * 0.56, h * 0.96],
    [w * 0.68, h * 0.72],
    [w * 0.66, h * 0.52],
    [w * 0.5, h * 0.39],
    [w * 0.14, h * 0.37],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    page.drawLine({
      start: { x: x + pts[i][0], y: baselineY + pts[i][1] },
      end: { x: x + pts[i + 1][0], y: baselineY + pts[i + 1][1] },
      thickness,
      color,
    });
  }
  page.drawLine({
    start: { x: x + w * 0.14, y: baselineY + h * 0.37 },
    end: { x: x + w * 0.78, y: baselineY - size * 0.02 },
    thickness: thickness * 1.05,
    color,
  });

  return w + size * 0.16;
}

function drawRupeeAmountRight(
  page: PDFPage,
  rightX: number,
  baselineY: number,
  amount: number,
  options: {
    font: PDFFont;
    size: number;
    color: ReturnType<typeof rgb>;
    isBold?: boolean;
    prefix?: string;
  }
) {
  const numStr = formatNumberIn(Math.abs(amount));
  const numWidth = options.font.widthOfTextAtSize(numStr, options.size);
  const symbolAdvance = options.size * 0.7 * 0.62 + options.size * 0.16;
  const prefixText = options.prefix ?? "";
  const prefixWidth = prefixText
    ? options.font.widthOfTextAtSize(prefixText, options.size)
    : 0;

  let cursorX = rightX - numWidth - symbolAdvance - prefixWidth;
  if (prefixText) {
    page.drawText(prefixText, {
      x: cursorX,
      y: baselineY,
      size: options.size,
      font: options.font,
      color: options.color,
    });
    cursorX += prefixWidth;
  }
  const advanced = drawRupeeGlyph(
    page,
    cursorX,
    baselineY,
    options.size,
    options.color,
    Boolean(options.isBold)
  );
  page.drawText(numStr, {
    x: cursorX + advanced,
    y: baselineY,
    size: options.size,
    font: options.font,
    color: options.color,
  });
}

function drawRightAlignedText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>
) {
  const safe = sanitizePdfText(text);
  const width = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, {
    x: rightX - width,
    y,
    size,
    font,
    color,
  });
}

function drawBrandCrest(
  page: PDFPage,
  x: number,
  topY: number,
  boldFont: PDFFont
) {
  const boxSize = 34;
  const bottomY = topY - boxSize;
  page.drawRectangle({
    x,
    y: bottomY,
    width: boxSize,
    height: boxSize,
    color: COLOR.ink,
    borderColor: COLOR.gold,
    borderWidth: 1.1,
  });
  page.drawText("F", {
    x: x + 6.5,
    y: bottomY + 11,
    size: 16,
    font: boldFont,
    color: COLOR.white,
  });
  page.drawText("M", {
    x: x + 15.5,
    y: bottomY + 11,
    size: 16,
    font: boldFont,
    color: COLOR.red,
  });
}

function decoratePageHeaderAndWatermark(
  page: PDFPage,
  isTestInvoice: boolean,
  boldFont: PDFFont
) {
  // Signature red top bar + subtle gold accent rule
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 4,
    width: PAGE_WIDTH,
    height: 4,
    color: COLOR.red,
  });
  page.drawLine({
    start: { x: 0, y: PAGE_HEIGHT - 5.5 },
    end: { x: PAGE_WIDTH, y: PAGE_HEIGHT - 5.5 },
    thickness: 0.9,
    color: COLOR.gold,
  });

  if (isTestInvoice) {
    page.drawText("TEST INVOICE", {
      x: 135,
      y: 350,
      size: 50,
      font: boldFont,
      color: COLOR.red,
      opacity: 0.06,
      rotate: degrees(32),
    });
  }
}

export async function generateOrderInvoicePdf(
  order: OrderRecord,
  settings: RestaurantSettings
): Promise<{ bytes: Uint8Array; filename: string }> {
  const model = buildInvoiceViewModel(order, settings);
  const document = await PDFDocument.create();
  document.setTitle(`Invoice ${model.invoiceNumber} - ${model.restaurantName}`);
  document.setAuthor(`${model.restaurantName} (${model.subtitle})`);

  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  const createPage = (): { page: PDFPage; y: number } => {
    const p = document.addPage(PageSizes.A4);
    decoratePageHeaderAndWatermark(p, model.isTestInvoice, bold);
    return { page: p, y: PAGE_HEIGHT - MARGIN + 6 };
  };

  let { page, y } = createPage();

  // Brand Header Left
  const headerTopY = y;
  drawBrandCrest(page, MARGIN, headerTopY, bold);
  const brandTextX = MARGIN + 44;
  const brandUpper = sanitizePdfText(model.restaurantName).toUpperCase();
  if (brandUpper === "FOOD MAFIA") {
    const foodW = bold.widthOfTextAtSize("FOOD ", 20);
    page.drawText("FOOD ", {
      x: brandTextX,
      y: headerTopY - 16,
      size: 20,
      font: bold,
      color: COLOR.ink,
    });
    page.drawText("MAFIA", {
      x: brandTextX + foodW,
      y: headerTopY - 16,
      size: 20,
      font: bold,
      color: COLOR.red,
    });
  } else {
    page.drawText(brandUpper, {
      x: brandTextX,
      y: headerTopY - 16,
      size: 20,
      font: bold,
      color: COLOR.ink,
    });
  }
  page.drawText(sanitizePdfText(model.subtitle).toUpperCase(), {
    x: brandTextX,
    y: headerTopY - 28,
    size: 8.5,
    font: bold,
    color: COLOR.gold,
  });

  let leftY = headerTopY - 46;
  const addressLines = wrapText(model.address, 250, regular, 8.5);
  for (const line of addressLines) {
    page.drawText(line, {
      x: MARGIN,
      y: leftY,
      size: 8.5,
      font: regular,
      color: COLOR.secondary,
    });
    leftY -= 12;
  }
  page.drawText(sanitizePdfText(`Phone: ${model.phone}`), {
    x: MARGIN,
    y: leftY,
    size: 8.5,
    font: regular,
    color: COLOR.secondary,
  });
  leftY -= 12;

  // Invoice Meta & Status Pill Right
  let rightY = headerTopY - 14;
  drawRightAlignedText(page, "INVOICE", PAGE_WIDTH - MARGIN, rightY, bold, 16, COLOR.ink);
  rightY -= 18;

  const pillColors =
    model.paymentStatusTone === "paid"
      ? { bg: COLOR.paidBg, border: COLOR.paidBorder, fg: COLOR.paidText }
      : model.paymentStatusTone === "failed"
        ? { bg: COLOR.failBg, border: COLOR.failBorder, fg: COLOR.failText }
        : { bg: COLOR.pendingBg, border: COLOR.pendingBorder, fg: COLOR.pendingText };
  const pillText = sanitizePdfText(model.paymentStatusLabel);
  const pillW = bold.widthOfTextAtSize(pillText, 8) + 16;
  const pillH = 16;
  page.drawRectangle({
    x: PAGE_WIDTH - MARGIN - pillW,
    y: rightY - 4,
    width: pillW,
    height: pillH,
    color: pillColors.bg,
    borderColor: pillColors.border,
    borderWidth: 0.8,
  });
  page.drawText(pillText, {
    x: PAGE_WIDTH - MARGIN - pillW + 8,
    y: rightY + 1,
    size: 8,
    font: bold,
    color: pillColors.fg,
  });
  rightY -= 18;

  const metaPairs: Array<[string, string]> = [
    ["Invoice No:", model.invoiceNumber],
    ["Order ID:", model.orderCode],
    ["Date:", model.issuedAtFormatted],
    ["Order Type:", model.orderTypeLabel],
  ];
  for (const [k, v] of metaPairs) {
    const valSafe = sanitizePdfText(v);
    const valW = bold.widthOfTextAtSize(valSafe, 8.5);
    page.drawText(valSafe, {
      x: PAGE_WIDTH - MARGIN - valW,
      y: rightY,
      size: 8.5,
      font: bold,
      color: COLOR.ink,
    });
    const keyW = regular.widthOfTextAtSize(k, 8.5);
    page.drawText(k, {
      x: PAGE_WIDTH - MARGIN - valW - keyW - 6,
      y: rightY,
      size: 8.5,
      font: regular,
      color: COLOR.muted,
    });
    rightY -= 12.5;
  }

  y = Math.min(leftY, rightY) - 10;

  if (model.isTestInvoice) {
    page.drawRectangle({
      x: MARGIN,
      y: y - 20,
      width: CONTENT_WIDTH,
      height: 22,
      color: COLOR.failBg,
      borderColor: COLOR.red,
      borderWidth: 0.9,
    });
    const warn = sanitizePdfText(model.testBannerText);
    const warnW = bold.widthOfTextAtSize(warn, 8.5);
    page.drawText(warn, {
      x: MARGIN + (CONTENT_WIDTH - warnW) / 2,
      y: y - 12.5,
      size: 8.5,
      font: bold,
      color: COLOR.failText,
    });
    y -= 30;
  }

  // Subtle gold + neutral separator
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 0.8,
    color: COLOR.border,
  });
  y -= 14;

  // Customer & Payment Details Card
  const halfW = (CONTENT_WIDTH - 12) / 2;
  const addressWrap = model.deliveryAddress
    ? wrapText(
        model.deliveryZoneName
          ? `${model.deliveryAddress} (${model.deliveryZoneName})`
          : model.deliveryAddress,
        halfW - 20,
        regular,
        8.5
      )
    : wrapText(model.fulfillmentAddressLabel, halfW - 20, regular, 8.5);
  const noteWrap = model.specialInstructions
    ? wrapText(`Note: ${model.specialInstructions}`, halfW - 20, regular, 8)
    : [];
  const payMethodWrap = wrapText(model.paymentMethodLabel, halfW - 20, regular, 8.5);

  const leftCardLines = 3 + addressWrap.length + noteWrap.length;
  const rightCardLines =
    2 +
    payMethodWrap.length +
    (model.razorpayPaymentId ? 1 : 0) +
    (model.razorpayOrderId ? 1 : 0) +
    (model.paymentReference && !model.razorpayPaymentId ? 1 : 0);
  const cardHeight = Math.max(leftCardLines, rightCardLines) * 12.5 + 22;

  page.drawRectangle({
    x: MARGIN,
    y: y - cardHeight,
    width: CONTENT_WIDTH,
    height: cardHeight,
    color: COLOR.tint,
    borderColor: COLOR.border,
    borderWidth: 0.8,
  });

  // Left: Bill To
  let cx = MARGIN + 10;
  let cy = y - 14;
  page.drawText("BILL TO", {
    x: cx,
    y: cy,
    size: 7.5,
    font: bold,
    color: COLOR.gold,
  });
  cy -= 13;
  page.drawText(sanitizePdfText(model.customerName), {
    x: cx,
    y: cy,
    size: 9.5,
    font: bold,
    color: COLOR.ink,
  });
  cy -= 12.5;
  page.drawText(sanitizePdfText(`Phone: ${model.customerPhone}`), {
    x: cx,
    y: cy,
    size: 8.5,
    font: regular,
    color: COLOR.secondary,
  });
  cy -= 12.5;
  for (const line of addressWrap) {
    page.drawText(line, {
      x: cx,
      y: cy,
      size: 8.5,
      font: regular,
      color: COLOR.secondary,
    });
    cy -= 12;
  }
  for (const line of noteWrap) {
    page.drawText(line, {
      x: cx,
      y: cy,
      size: 8,
      font: regular,
      color: COLOR.muted,
    });
    cy -= 11;
  }

  // Right: Payment Verification
  cx = MARGIN + halfW + 22;
  cy = y - 14;
  page.drawText("PAYMENT SUMMARY", {
    x: cx,
    y: cy,
    size: 7.5,
    font: bold,
    color: COLOR.gold,
  });
  cy -= 13;
  for (const line of payMethodWrap) {
    page.drawText(line, {
      x: cx,
      y: cy,
      size: 8.5,
      font: bold,
      color: COLOR.ink,
    });
    cy -= 12;
  }
  page.drawText(
    sanitizePdfText(
      `Verification: ${
        model.signatureVerified
          ? "Server Verified (HMAC-SHA256)"
          : model.isPaid
            ? "Confirmed Paid"
            : "Awaiting Settlement"
      }`
    ),
    {
      x: cx,
      y: cy,
      size: 8,
      font: regular,
      color: model.signatureVerified || model.isPaid ? COLOR.paidText : COLOR.secondary,
    }
  );
  cy -= 12;
  if (model.razorpayPaymentId) {
    page.drawText(sanitizePdfText(`Payment Ref: ${model.razorpayPaymentId}`), {
      x: cx,
      y: cy,
      size: 8,
      font: regular,
      color: COLOR.secondary,
    });
    cy -= 11.5;
  }
  if (model.razorpayOrderId) {
    page.drawText(sanitizePdfText(`Gateway Order: ${model.razorpayOrderId}`), {
      x: cx,
      y: cy,
      size: 8,
      font: regular,
      color: COLOR.muted,
    });
    cy -= 11.5;
  }
  if (model.paymentReference && !model.razorpayPaymentId) {
    page.drawText(sanitizePdfText(`Ref: ${model.paymentReference}`), {
      x: cx,
      y: cy,
      size: 8,
      font: regular,
      color: COLOR.secondary,
    });
  }

  y -= cardHeight + 18;

  const drawTableHeader = (targetPage: PDFPage, atY: number): number => {
    targetPage.drawRectangle({
      x: MARGIN,
      y: atY - 17,
      width: CONTENT_WIDTH,
      height: 21,
      color: COLOR.ink,
    });
    targetPage.drawText("ITEM DESCRIPTION", {
      x: COL.itemX,
      y: atY - 10,
      size: 8,
      font: bold,
      color: COLOR.white,
    });
    drawRightAlignedText(targetPage, "QTY", COL.qtyRight, atY - 10, bold, 8, COLOR.white);
    drawRightAlignedText(targetPage, "UNIT PRICE", COL.unitRight, atY - 10, bold, 8, COLOR.white);
    drawRightAlignedText(targetPage, "LINE TOTAL", COL.totalRight, atY - 10, bold, 8, COLOR.white);
    return atY - 27;
  };

  const drawContinuationHeader = (targetPage: PDFPage): number => {
    let nextY = PAGE_HEIGHT - MARGIN + 6;
    targetPage.drawText(
      sanitizePdfText(`${model.restaurantName} - ${model.subtitle}`),
      {
        x: MARGIN,
        y: nextY - 12,
        size: 10,
        font: bold,
        color: COLOR.ink,
      }
    );
    drawRightAlignedText(
      targetPage,
      `Invoice ${model.invoiceNumber} (Continued)`,
      PAGE_WIDTH - MARGIN,
      nextY - 12,
      bold,
      9,
      COLOR.gold
    );
    nextY -= 22;
    targetPage.drawLine({
      start: { x: MARGIN, y: nextY },
      end: { x: PAGE_WIDTH - MARGIN, y: nextY },
      thickness: 0.7,
      color: COLOR.border,
    });
    return nextY - 14;
  };

  y = drawTableHeader(page, y);

  // Item Rows with full word wrap + page breaks
  for (const item of model.items) {
    const titleLabel = item.isDemo ? `${item.name} [Sample Price]` : item.name;
    const titleLines = wrapText(titleLabel, COL.itemWidth, bold, 9.5);
    const optionLines = item.optionLabels.flatMap((opt) =>
      wrapText(`+ ${opt}`, COL.itemWidth - 10, regular, 8)
    );
    const itemNoteLines = item.specialInstructions
      ? wrapText(`Note: ${item.specialInstructions}`, COL.itemWidth - 10, regular, 8)
      : [];

    const rowHeight =
      titleLines.length * 12.5 +
      optionLines.length * 10.5 +
      itemNoteLines.length * 10.5 +
      10;

    if (y - rowHeight < FOOTER_GUARD_Y) {
      const next = createPage();
      page = next.page;
      y = drawContinuationHeader(page);
      y = drawTableHeader(page, y);
    }

    const rowStartY = y;
    let lineY = rowStartY;
    for (const line of titleLines) {
      page.drawText(line, {
        x: COL.itemX,
        y: lineY,
        size: 9.5,
        font: bold,
        color: COLOR.ink,
      });
      lineY -= 12.5;
    }
    for (const line of optionLines) {
      page.drawText(line, {
        x: COL.itemX + 10,
        y: lineY,
        size: 8,
        font: regular,
        color: COLOR.secondary,
      });
      lineY -= 10.5;
    }
    for (const line of itemNoteLines) {
      page.drawText(line, {
        x: COL.itemX + 10,
        y: lineY,
        size: 8,
        font: regular,
        color: COLOR.muted,
      });
      lineY -= 10.5;
    }

    drawRightAlignedText(
      page,
      String(item.quantity),
      COL.qtyRight,
      rowStartY,
      regular,
      9,
      COLOR.ink
    );
    drawRupeeAmountRight(page, COL.unitRight, rowStartY, item.unitPriceInr, {
      font: regular,
      size: 9,
      color: COLOR.secondary,
    });
    drawRupeeAmountRight(page, COL.totalRight, rowStartY, item.lineTotalInr, {
      font: bold,
      size: 9.5,
      color: COLOR.ink,
      isBold: true,
    });

    const dividerY = rowStartY - rowHeight + 5;
    page.drawLine({
      start: { x: MARGIN, y: dividerY },
      end: { x: PAGE_WIDTH - MARGIN, y: dividerY },
      thickness: 0.5,
      color: COLOR.border,
    });
    y = dividerY - 11;
  }

  // Summary Block Guard (avoid page split)
  const summaryRows: Array<{ label: string; amount: number; prefix?: string; note?: string }> = [
    { label: "Subtotal", amount: model.subtotalInr },
  ];
  if (model.discountInr > 0) {
    summaryRows.push({
      label: model.couponCode ? `Discount (${model.couponCode})` : "Discount",
      amount: model.discountInr,
      prefix: "-",
    });
  }
  summaryRows.push({
    label: "Packaging Charges",
    amount: model.packagingChargesInr,
  });
  if (model.showDeliveryLine) {
    summaryRows.push({
      label: "Delivery Charges",
      amount: model.deliveryFeeInr,
    });
  }
  summaryRows.push({
    label: model.taxLabel,
    amount: model.taxInr,
  });

  const summaryBlockHeight = summaryRows.length * 16 + 105;
  if (y - summaryBlockHeight < FOOTER_GUARD_Y) {
    const next = createPage();
    page = next.page;
    y = drawContinuationHeader(page);
  }

  y -= 4;
  const labelX = MARGIN + 260;
  for (const row of summaryRows) {
    page.drawText(sanitizePdfText(row.label), {
      x: labelX,
      y,
      size: 9,
      font: regular,
      color: COLOR.secondary,
    });
    drawRupeeAmountRight(page, COL.totalRight, y, row.amount, {
      font: regular,
      size: 9,
      color: COLOR.ink,
      prefix: row.prefix,
    });
    y -= 16;
  }

  // Final Payable Highlight Box
  const totalBoxH = 26;
  page.drawRectangle({
    x: labelX - 10,
    y: y - totalBoxH + 14,
    width: PAGE_WIDTH - MARGIN - (labelX - 10),
    height: totalBoxH,
    color: COLOR.tint,
    borderColor: COLOR.borderDark,
    borderWidth: 1,
  });
  page.drawText("TOTAL PAYABLE", {
    x: labelX,
    y: y - 4,
    size: 10.5,
    font: bold,
    color: COLOR.ink,
  });
  drawRupeeAmountRight(page, COL.totalRight, y - 4, model.totalPayableInr, {
    font: bold,
    size: 11.5,
    color: COLOR.red,
    isBold: true,
  });
  y -= 30;

  page.drawText(model.isPaid ? "Amount Paid" : "Balance Due", {
    x: labelX,
    y,
    size: 9,
    font: bold,
    color: model.isPaid ? COLOR.paidText : COLOR.pendingText,
  });
  drawRupeeAmountRight(
    page,
    COL.totalRight,
    y,
    model.isPaid ? model.amountPaidInr : model.balanceDueInr,
    {
      font: bold,
      size: 9.5,
      color: model.isPaid ? COLOR.paidText : COLOR.pendingText,
      isBold: true,
    }
  );
  y -= 24;

  // Thank-You Footer Block
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 0.8,
    color: COLOR.gold,
  });
  y -= 16;
  const tyHead = sanitizePdfText(model.thankYouHeadline);
  const tyHeadW = bold.widthOfTextAtSize(tyHead, 9.5);
  page.drawText(tyHead, {
    x: MARGIN + (CONTENT_WIDTH - tyHeadW) / 2,
    y,
    size: 9.5,
    font: bold,
    color: COLOR.red,
  });
  y -= 13;
  const tySub = sanitizePdfText(model.thankYouSubtext);
  const tySubW = regular.widthOfTextAtSize(tySub, 8);
  page.drawText(tySub, {
    x: MARGIN + (CONTENT_WIDTH - tySubW) / 2,
    y,
    size: 8,
    font: regular,
    color: COLOR.muted,
  });

  // Page numbers across all generated pages
  const pages = document.getPages();
  pages.forEach((p, idx) => {
    const pageLabel = `Page ${idx + 1} of ${pages.length}`;
    p.drawLine({
      start: { x: MARGIN, y: 36 },
      end: { x: PAGE_WIDTH - MARGIN, y: 36 },
      thickness: 0.5,
      color: COLOR.border,
    });
    p.drawText(sanitizePdfText(`${model.restaurantName} (${model.subtitle})`), {
      x: MARGIN,
      y: 23,
      size: 7.5,
      font: regular,
      color: COLOR.muted,
    });
    drawRightAlignedText(p, pageLabel, PAGE_WIDTH - MARGIN, 23, regular, 7.5, COLOR.muted);
  });

  return {
    bytes: await document.save(),
    filename: `Invoice_${safeFilename(model.invoiceNumber)}_${safeFilename(model.orderCode)}.pdf`,
  };
}
