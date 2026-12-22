import {
  PDFDocument,
  PageSizes,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type {
  ItemFulfillmentMode,
  OrderStatus,
  OrderType,
  PaymentStatus,
} from "@prisma/client";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/order-utils";

export interface InvoicePdfItem {
  productTitle: string;
  variantLabel: string;
  sku: string;
  quantity: number;
  unitPriceBdt: number;
  itemFulfillmentMode: ItemFulfillmentMode;
  warrantyMonths: number;
  inventoryUnits: Array<{
    imeiOrSerial: string;
    warrantyEndsAt: Date | string | null;
  }>;
}

export interface InvoicePdfData {
  orderNumber: string;
  createdAt: Date | string;
  status: OrderStatus;
  orderType: OrderType;
  paymentStatus: PaymentStatus;
  customerName: string;
  customerPhone: string;
  division: string;
  district: string;
  address: string;
  note?: string | null;
  subtotal: number;
  deliveryFee: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  items: InvoicePdfItem[];
}

const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  IN_STOCK: "In-Stock",
  PRE_BOOK: "Pre-Book",
  MIXED: "Mixed (In-Stock + Pre-Book)",
};

const STORE_NAME = "Buynify";
const STORE_URL = "https://buynify.saifabrar.me/";
const STORE_PHONE = "+880 1700-000000";
const STORE_EMAIL = "support@buynify.com";

const PAGE_WIDTH = PageSizes.A4[0]; // 595.28
const PAGE_HEIGHT = PageSizes.A4[1]; // 841.89
const MARGIN_X = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 515.28
const BOTTOM_SAFE_Y = 72;

// Color palette (clean slate / zinc)
const COLOR_DARK = rgb(0.094, 0.094, 0.106); // #18181b
const COLOR_TEXT = rgb(0.153, 0.153, 0.165); // #27272a
const COLOR_MUTED = rgb(0.443, 0.443, 0.478); // #71717a
const COLOR_BORDER = rgb(0.894, 0.894, 0.906); // #e4e4e7
const COLOR_SURFACE = rgb(0.961, 0.961, 0.969); // #f5f5f7
const COLOR_WHITE = rgb(1, 1, 1);
const COLOR_EMERALD = rgb(0.024, 0.373, 0.275); // #065f46
const COLOR_AMBER = rgb(0.573, 0.251, 0.055); // #92400e

/**
 * StandardFonts.Helvetica only supports WinAnsi (Latin-1) characters.
 * Normalize common typography and strip unsupported Unicode glyphs so PDF
 * generation never throws on customer notes, product titles, or symbols.
 */
function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/\u09F3/g, "BDT ") // Bengali taka symbol
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00B7/g, "|")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function formatMoneyBdt(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = Math.abs(safe).toLocaleString("en-US");
  return safe < 0 ? `-BDT ${formatted}` : `BDT ${formatted}`;
}

function formatDate(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizeWinAnsi(text).trim();
  if (!safe) return [];

  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Handle single tokens longer than maxWidth (e.g., long SKUs / serials)
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            const nextChunk = chunk + ch;
            if (font.widthOfTextAtSize(nextChunk, fontSize) <= maxWidth) {
              chunk = nextChunk;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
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
  const safe = sanitizeWinAnsi(text);
  const width = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, {
    x: rightX - width,
    y,
    size,
    font,
    color,
  });
}

function formatWarrantySummary(item: InvoicePdfItem): string[] {
  const lines: string[] = [];
  const endDates = item.inventoryUnits
    .map((u) => u.warrantyEndsAt)
    .filter((d): d is Date | string => Boolean(d))
    .map((d) => formatDate(d));

  const uniqueEndDates = Array.from(new Set(endDates));

  if (item.warrantyMonths > 0) {
    lines.push(`${item.warrantyMonths} Months`);
  }
  if (uniqueEndDates.length === 1) {
    lines.push(`Until ${uniqueEndDates[0]}`);
  } else if (uniqueEndDates.length > 1) {
    lines.push(`Ends: ${uniqueEndDates.join(", ")}`);
  }

  if (lines.length === 0) {
    lines.push("-");
  }
  return lines;
}

export async function generateInvoicePdf(
  order: InvoicePdfData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Invoice ${order.orderNumber} - ${STORE_NAME}`);
  pdfDoc.setAuthor(STORE_NAME);
  pdfDoc.setSubject(`Order Invoice ${order.orderNumber}`);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Table column geometry (total = CONTENT_WIDTH = 515.28)
  const colX = {
    num: MARGIN_X,
    item: MARGIN_X + 22,
    mode: MARGIN_X + 258,
    warranty: MARGIN_X + 318,
    qty: MARGIN_X + 382,
    unit: MARGIN_X + 412,
    total: MARGIN_X + 464,
    right: MARGIN_X + CONTENT_WIDTH,
  };
  const colWidths = {
    item: colX.mode - colX.item - 8,
    warranty: colX.qty - colX.warranty - 6,
  };

  let page = pdfDoc.addPage(PageSizes.A4);
  let y = PAGE_HEIGHT - 44;

  const drawTableHeader = () => {
    const headerHeight = 24;
    page.drawRectangle({
      x: MARGIN_X,
      y: y - headerHeight,
      width: CONTENT_WIDTH,
      height: headerHeight,
      color: COLOR_DARK,
    });
    const textY = y - 16;
    page.drawText("#", {
      x: colX.num + 6,
      y: textY,
      size: 8,
      font: fontBold,
      color: COLOR_WHITE,
    });
    page.drawText("ITEM / VARIANT / IMEI", {
      x: colX.item,
      y: textY,
      size: 8,
      font: fontBold,
      color: COLOR_WHITE,
    });
    page.drawText("MODE", {
      x: colX.mode,
      y: textY,
      size: 8,
      font: fontBold,
      color: COLOR_WHITE,
    });
    page.drawText("WARRANTY", {
      x: colX.warranty,
      y: textY,
      size: 8,
      font: fontBold,
      color: COLOR_WHITE,
    });
    drawRightAlignedText(page, "QTY", colX.unit - 8, textY, fontBold, 8, COLOR_WHITE);
    drawRightAlignedText(page, "UNIT", colX.total - 6, textY, fontBold, 8, COLOR_WHITE);
    drawRightAlignedText(page, "TOTAL", colX.right - 6, textY, fontBold, 8, COLOR_WHITE);
    y -= headerHeight;
  };

  const addContinuationPage = () => {
    page = pdfDoc.addPage(PageSizes.A4);
    y = PAGE_HEIGHT - 44;
    page.drawText(sanitizeWinAnsi(`${STORE_NAME} - Invoice ${order.orderNumber} (cont.)`), {
      x: MARGIN_X,
      y,
      size: 10,
      font: fontBold,
      color: COLOR_DARK,
    });
    y -= 20;
    drawTableHeader();
  };

  // --- Header Band ---
  // Brand logo mark
  page.drawRectangle({
    x: MARGIN_X,
    y: y - 34,
    width: 34,
    height: 34,
    color: COLOR_DARK,
  });
  page.drawText("B", {
    x: MARGIN_X + 10.5,
    y: y - 24,
    size: 19,
    font: fontBold,
    color: COLOR_WHITE,
  });

  page.drawText(STORE_NAME, {
    x: MARGIN_X + 44,
    y: y - 14,
    size: 18,
    font: fontBold,
    color: COLOR_DARK,
  });
  page.drawText(STORE_URL, {
    x: MARGIN_X + 44,
    y: y - 27,
    size: 8.5,
    font: fontRegular,
    color: COLOR_MUTED,
  });
  page.drawText(`Phone / WhatsApp: ${STORE_PHONE}  |  ${STORE_EMAIL}`, {
    x: MARGIN_X + 44,
    y: y - 38,
    size: 8,
    font: fontRegular,
    color: COLOR_MUTED,
  });

  // Right side: INVOICE title + order number
  drawRightAlignedText(page, "INVOICE", colX.right, y - 15, fontBold, 22, COLOR_DARK);
  drawRightAlignedText(
    page,
    order.orderNumber,
    colX.right,
    y - 31,
    fontBold,
    10.5,
    COLOR_TEXT
  );

  y -= 52;
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: colX.right, y },
    thickness: 1.2,
    color: COLOR_DARK,
  });
  y -= 18;

  // --- Metadata + Bill To / Ship To Cards ---
  const cardGap = 14;
  const leftCardWidth = (CONTENT_WIDTH - cardGap) * 0.54;
  const rightCardWidth = CONTENT_WIDTH - cardGap - leftCardWidth;
  const rightCardX = MARGIN_X + leftCardWidth + cardGap;

  const addressLines = wrapText(order.address, fontRegular, 8.8, leftCardWidth - 24);
  const noteLines = order.note
    ? wrapText(`Note: ${order.note}`, fontRegular, 8, leftCardWidth - 24)
    : [];

  const leftCardHeight =
    66 + addressLines.length * 11.5 + (noteLines.length > 0 ? noteLines.length * 10.5 + 6 : 0);
  const rightCardHeight = Math.max(leftCardHeight, 98);
  const cardHeight = Math.max(leftCardHeight, rightCardHeight);

  // Left card: Bill To / Ship To
  page.drawRectangle({
    x: MARGIN_X,
    y: y - cardHeight,
    width: leftCardWidth,
    height: cardHeight,
    color: COLOR_SURFACE,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75,
  });

  let ly = y - 16;
  page.drawText("BILL TO / SHIP TO", {
    x: MARGIN_X + 12,
    y: ly,
    size: 7.5,
    font: fontBold,
    color: COLOR_MUTED,
  });
  ly -= 14;
  page.drawText(sanitizeWinAnsi(order.customerName), {
    x: MARGIN_X + 12,
    y: ly,
    size: 10.5,
    font: fontBold,
    color: COLOR_DARK,
  });
  ly -= 13;
  page.drawText(sanitizeWinAnsi(order.customerPhone), {
    x: MARGIN_X + 12,
    y: ly,
    size: 9,
    font: fontRegular,
    color: COLOR_TEXT,
  });
  ly -= 13;
  for (const line of addressLines) {
    page.drawText(line, {
      x: MARGIN_X + 12,
      y: ly,
      size: 8.8,
      font: fontRegular,
      color: COLOR_TEXT,
    });
    ly -= 11.5;
  }
  page.drawText(sanitizeWinAnsi(`${order.district}, ${order.division}`), {
    x: MARGIN_X + 12,
    y: ly,
    size: 8.5,
    font: fontRegular,
    color: COLOR_MUTED,
  });
  ly -= 12;
  if (noteLines.length > 0) {
    ly -= 2;
    for (const line of noteLines) {
      page.drawText(line, {
        x: MARGIN_X + 12,
        y: ly,
        size: 8,
        font: fontRegular,
        color: COLOR_MUTED,
      });
      ly -= 10.5;
    }
  }

  // Right card: Order Metadata
  page.drawRectangle({
    x: rightCardX,
    y: y - cardHeight,
    width: rightCardWidth,
    height: cardHeight,
    color: COLOR_WHITE,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75,
  });

  const metaRows: Array<[string, string]> = [
    ["Order Date", formatDate(order.createdAt)],
    ["Order Status", ORDER_STATUS_LABELS[order.status] ?? order.status],
    ["Fulfillment Type", ORDER_TYPE_LABELS[order.orderType] ?? order.orderType],
    ["Payment Status", PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus],
  ];

  let ry = y - 16;
  page.drawText("ORDER DETAILS", {
    x: rightCardX + 12,
    y: ry,
    size: 7.5,
    font: fontBold,
    color: COLOR_MUTED,
  });
  ry -= 15;
  for (const [label, value] of metaRows) {
    page.drawText(label, {
      x: rightCardX + 12,
      y: ry,
      size: 8.5,
      font: fontRegular,
      color: COLOR_MUTED,
    });
    drawRightAlignedText(
      page,
      value,
      rightCardX + rightCardWidth - 12,
      ry,
      fontBold,
      8.5,
      COLOR_DARK
    );
    ry -= 15.5;
  }

  y -= cardHeight + 20;

  // --- Items Table ---
  drawTableHeader();

  for (let i = 0; i < order.items.length; i++) {
    const item = order.items[i];
    const titleLines = wrapText(item.productTitle, fontBold, 9, colWidths.item);
    const variantLines = wrapText(
      `${item.variantLabel} | SKU: ${item.sku}`,
      fontRegular,
      7.7,
      colWidths.item
    );

    const serialLines: string[] = [];
    if (item.inventoryUnits.length > 0) {
      const serialText = `IMEI/SN: ${item.inventoryUnits
        .map((u) => u.imeiOrSerial)
        .join(", ")}`;
      serialLines.push(
        ...wrapText(serialText, fontRegular, 7.5, colWidths.item)
      );
    }

    const warrantyRawLines = formatWarrantySummary(item);
    const warrantyLines: string[] = [];
    for (const wl of warrantyRawLines) {
      warrantyLines.push(
        ...wrapText(wl, fontRegular, 7.8, colWidths.warranty)
      );
    }

    const itemContentHeight =
      titleLines.length * 11.5 +
      variantLines.length * 10 +
      (serialLines.length > 0 ? serialLines.length * 9.5 + 3 : 0);
    const warrantyContentHeight = warrantyLines.length * 10;
    const rowHeight = Math.max(32, itemContentHeight + 14, warrantyContentHeight + 14);

    if (y - rowHeight < BOTTOM_SAFE_Y) {
      addContinuationPage();
    }

    // Subtle zebra striping
    if (i % 2 === 1) {
      page.drawRectangle({
        x: MARGIN_X,
        y: y - rowHeight,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: COLOR_SURFACE,
      });
    }

    const rowTopY = y - 13;

    // #
    page.drawText(String(i + 1), {
      x: colX.num + 6,
      y: rowTopY,
      size: 8.5,
      font: fontRegular,
      color: COLOR_MUTED,
    });

    // Item title + variant + IMEI/serials
    let itemY = rowTopY;
    for (const line of titleLines) {
      page.drawText(line, {
        x: colX.item,
        y: itemY,
        size: 9,
        font: fontBold,
        color: COLOR_DARK,
      });
      itemY -= 11.5;
    }
    for (const line of variantLines) {
      page.drawText(line, {
        x: colX.item,
        y: itemY,
        size: 7.7,
        font: fontRegular,
        color: COLOR_MUTED,
      });
      itemY -= 10;
    }
    if (serialLines.length > 0) {
      itemY -= 2;
      for (const line of serialLines) {
        page.drawText(line, {
          x: colX.item,
          y: itemY,
          size: 7.5,
          font: fontRegular,
          color: COLOR_TEXT,
        });
        itemY -= 9.5;
      }
    }

    // Fulfillment Mode tag
    const isPreBook = item.itemFulfillmentMode === "PRE_BOOK";
    page.drawText(isPreBook ? "Pre-Book" : "In-Stock", {
      x: colX.mode,
      y: rowTopY,
      size: 8,
      font: fontBold,
      color: isPreBook ? COLOR_AMBER : COLOR_EMERALD,
    });

    // Warranty
    let wy = rowTopY;
    for (const line of warrantyLines) {
      page.drawText(line, {
        x: colX.warranty,
        y: wy,
        size: 7.8,
        font: fontRegular,
        color: line === "-" ? COLOR_MUTED : COLOR_TEXT,
      });
      wy -= 10;
    }

    // Qty, Unit Price, Line Total
    drawRightAlignedText(
      page,
      String(item.quantity),
      colX.unit - 8,
      rowTopY,
      fontRegular,
      8.5,
      COLOR_DARK
    );
    drawRightAlignedText(
      page,
      formatMoneyBdt(item.unitPriceBdt).replace("BDT ", ""),
      colX.total - 6,
      rowTopY,
      fontRegular,
      8.2,
      COLOR_TEXT
    );
    drawRightAlignedText(
      page,
      formatMoneyBdt(item.unitPriceBdt * item.quantity).replace("BDT ", ""),
      colX.right - 6,
      rowTopY,
      fontBold,
      8.5,
      COLOR_DARK
    );

    y -= rowHeight;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: colX.right, y },
      thickness: 0.6,
      color: COLOR_BORDER,
    });
  }

  // Note currency above summary if table has items
  y -= 10;
  drawRightAlignedText(
    page,
    "All prices in Bangladeshi Taka (BDT)",
    colX.right,
    y,
    fontRegular,
    7.5,
    COLOR_MUTED
  );
  y -= 16;

  // --- Summary Box ---
  const balanceDue = Math.max(0, order.grandTotal - order.paidAmount);
  const summaryRows: Array<{
    label: string;
    value: string;
    bold?: boolean;
    color?: ReturnType<typeof rgb>;
    dividerBefore?: boolean;
  }> = [
    { label: "Subtotal", value: formatMoneyBdt(order.subtotal) },
  ];
  if (order.discountTotal > 0) {
    summaryRows.push({
      label: "Discount",
      value: `-${formatMoneyBdt(order.discountTotal)}`,
      color: COLOR_EMERALD,
    });
  }
  summaryRows.push(
    { label: "Delivery Fee", value: formatMoneyBdt(order.deliveryFee) },
    {
      label: "Grand Total",
      value: formatMoneyBdt(order.grandTotal),
      bold: true,
      dividerBefore: true,
    },
    { label: "Paid Amount", value: formatMoneyBdt(order.paidAmount) },
    {
      label: "Balance Due",
      value: formatMoneyBdt(balanceDue),
      bold: true,
      color: balanceDue > 0 ? COLOR_DARK : COLOR_EMERALD,
      dividerBefore: true,
    }
  );

  const summaryBoxWidth = 232;
  const summaryBoxX = colX.right - summaryBoxWidth;
  const summaryBoxHeight = 20 + summaryRows.length * 18;

  if (y - summaryBoxHeight < BOTTOM_SAFE_Y) {
    page = pdfDoc.addPage(PageSizes.A4);
    y = PAGE_HEIGHT - 48;
  }

  page.drawRectangle({
    x: summaryBoxX,
    y: y - summaryBoxHeight,
    width: summaryBoxWidth,
    height: summaryBoxHeight,
    color: COLOR_SURFACE,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75,
  });

  let sy = y - 18;
  for (const row of summaryRows) {
    if (row.dividerBefore) {
      page.drawLine({
        start: { x: summaryBoxX + 12, y: sy + 10 },
        end: { x: summaryBoxX + summaryBoxWidth - 12, y: sy + 10 },
        thickness: 0.75,
        color: COLOR_BORDER,
      });
      sy -= 3;
    }
    const font = row.bold ? fontBold : fontRegular;
    const size = row.bold ? 9.8 : 8.8;
    const color = row.color ?? (row.bold ? COLOR_DARK : COLOR_TEXT);
    page.drawText(row.label, {
      x: summaryBoxX + 12,
      y: sy,
      size,
      font,
      color: row.bold ? COLOR_DARK : COLOR_MUTED,
    });
    drawRightAlignedText(
      page,
      row.value,
      summaryBoxX + summaryBoxWidth - 12,
      sy,
      font,
      size,
      color
    );
    sy -= 17;
  }

  // --- Footer on every page ---
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  for (let idx = 0; idx < totalPages; idx++) {
    const p = pages[idx];
    const footerLineY = 52;
    p.drawLine({
      start: { x: MARGIN_X, y: footerLineY },
      end: { x: colX.right, y: footerLineY },
      thickness: 0.6,
      color: COLOR_BORDER,
    });
    p.drawText(
      "Warranty & Return: Keep this invoice and original packaging for warranty claims. Physical/liquid damage is excluded.",
      {
        x: MARGIN_X,
        y: footerLineY - 13,
        size: 7.2,
        font: fontRegular,
        color: COLOR_MUTED,
      }
    );
    p.drawText(
      `Thank you for shopping with ${STORE_NAME}.  |  ${STORE_URL}`,
      {
        x: MARGIN_X,
        y: footerLineY - 25,
        size: 7.6,
        font: fontBold,
        color: COLOR_TEXT,
      }
    );
    drawRightAlignedText(
      p,
      `Page ${idx + 1} of ${totalPages}`,
      colX.right,
      footerLineY - 25,
      fontRegular,
      7.4,
      COLOR_MUTED
    );
  }

  return pdfDoc.save();
}
