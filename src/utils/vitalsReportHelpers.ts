import * as htmlToImage from 'html-to-image';
import { jsPDF } from 'jspdf';
import { Member, Medicine, Reading } from '../types';

export type ReportDaysRange = '7' | '15' | '30' | '90' | 'all';

export interface ClinicalStatusDisplay {
  label: string;
  color: string;
}

// Clinical status text colors (strictly text-only — zero boxes, fills, or borders)
export const STATUS_COLORS = {
  optimal: '#0D9488', // Medical Teal / Optimal
  healthy: '#059669', // Emerald / Controlled
  watch: '#D97706', // Warm Amber / Watch
  elevated: '#EA580C', // Warm Orange / Pre-Hypertension / Raised
  high: '#DC2626', // Clinical Red / Consult Doctor
  muted: '#94A3B8', // Neutral Slate / Pending / No Data
} as const;

/**
 * Generates exact sanitized filename base for exported PDFs & browser print titles:
 * `<member_name>_pehleCURE-vitalsReport`
 */
export function getVitalsReportFilename(memberName?: string): string {
  const safeName = (memberName || 'Member')
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '_');
  return `${safeName || 'Member'}_pehleCURE-vitalsReport`;
}

/**
 * Cleanly formats raw DOB strings (ISO timestamps like `1975-03-01T00:00:00.000Z`,
 * `YYYY-MM-DD`, or bare year `1958`) into readable clinical format (`01 Mar 1975`).
 */
export function formatDobDisplay(dob?: string): string {
  if (!dob) return 'Not recorded';
  const trimmed = dob.trim();
  if (!trimmed) return 'Not recorded';

  // Bare 4-digit year
  if (/^(19|20)\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  return trimmed;
}

/**
 * Computes age in completed years from DOB string.
 */
export function computeAgeYears(dob?: string): number | null {
  if (!dob) return null;
  const trimmed = dob.trim();
  if (!trimmed) return null;

  const yearMatch = trimmed.match(/\b(19\d{2}|20\d{2})\b/);
  if (!yearMatch) return null;

  const birthYear = parseInt(yearMatch[1], 10);
  const now = new Date();
  let age = now.getFullYear() - birthYear;

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && trimmed.length >= 8) {
    const monthDiff = now.getMonth() - parsed.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < parsed.getDate())) {
      age -= 1;
    }
  }

  if (age < 0 || age > 125) return null;
  return age;
}

/**
 * Generates deterministic clinical Document ID: `PC-RPT-YYYYMMDD-<SHORT>`
 */
export function generateDocumentId(memberId: string, date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const cleaned = (memberId || 'MEM').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = cleaned.slice(-4).padStart(4, '0');
  return `PC-RPT-${yyyy}${mm}${dd}-${suffix}`;
}

/**
 * Formats compact short date string (e.g. `11 Dec 2026`).
 */
export function formatClinicalDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats clinical log timestamp (e.g. `10 Dec, 08:15 am`).
 */
export function formatLogTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Returns reporting window labels for header metadata and section headers.
 */
export function getWindowMetadata(daysRange: ReportDaysRange, now: Date = new Date()): {
  shortPrefix: string;
  headerRangeText: string;
  chartPrefix: string;
} {
  if (daysRange === 'all') {
    return {
      shortPrefix: 'ALL-TIME',
      headerRangeText: 'All Recorded History',
      chartPrefix: 'All-Time',
    };
  }

  const days = Number(daysRange);
  const startDate = new Date(now.getTime() - days * 86400000);
  const startLabel = startDate.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
  const endLabel = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return {
    shortPrefix: `${days}-DAY`,
    headerRangeText: `Past ${days} Days (${startLabel} – ${endLabel})`,
    chartPrefix: `${days}-Day`,
  };
}

/**
 * Computes Asian-Indian clinical BMI classification (WHO Asia-Pacific / ICMR cutoffs):
 * < 18.5 Underweight | 18.5–22.9 Healthy Range | 23.0–24.9 Overweight | >= 25.0 Obese
 */
export function computeAsianBmi(
  weightKg?: number | null,
  heightCm?: number | null
): { bmi: number | null; status: ClinicalStatusDisplay } {
  if (!weightKg || !heightCm || heightCm <= 0) {
    return {
      bmi: null,
      status: { label: 'No Data', color: STATUS_COLORS.muted },
    };
  }

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  if (bmi < 18.5) {
    return {
      bmi,
      status: { label: 'Underweight • Watch', color: STATUS_COLORS.watch },
    };
  }
  if (bmi <= 22.9) {
    return {
      bmi,
      status: { label: 'Healthy Range', color: STATUS_COLORS.healthy },
    };
  }
  if (bmi <= 24.9) {
    return {
      bmi,
      status: { label: 'Overweight • Watch', color: STATUS_COLORS.elevated },
    };
  }
  return {
    bmi,
    status: { label: 'Obese • Monitor', color: STATUS_COLORS.high },
  };
}

/**
 * Standardized single-line BP clinical status (text-only, never verbose warnings).
 */
export function getBpClinicalStatus(
  systolic?: number | null,
  diastolic?: number | null
): ClinicalStatusDisplay {
  if (!systolic || !diastolic) {
    return { label: 'No Data', color: STATUS_COLORS.muted };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { label: 'High • Monitor Closely', color: STATUS_COLORS.high };
  }
  if (systolic >= 120 || diastolic >= 80) {
    return { label: 'Pre-Hypertension • Watch', color: STATUS_COLORS.elevated };
  }
  if (systolic < 90 || diastolic < 60) {
    return { label: 'Low • Monitor', color: STATUS_COLORS.watch };
  }
  return { label: 'Normal', color: STATUS_COLORS.optimal };
}

/**
 * Standardized single-line Blood Sugar clinical status by timing context.
 */
export function getSugarClinicalStatus(
  sugar?: number | null,
  context?: 'fasting' | 'after_meal' | 'random'
): ClinicalStatusDisplay {
  if (!sugar) {
    return { label: 'No Data', color: STATUS_COLORS.muted };
  }

  if (sugar < 70) {
    return { label: 'Low • Monitor Closely', color: STATUS_COLORS.high };
  }

  if (context === 'fasting') {
    if (sugar < 100) {
      return { label: 'Optimal / Normal', color: STATUS_COLORS.optimal };
    }
    if (sugar <= 125) {
      return { label: 'Slightly Raised • Watch', color: STATUS_COLORS.elevated };
    }
    return { label: 'High Sugar • Consult Doctor', color: STATUS_COLORS.high };
  }

  // Post-meal or random
  if (sugar < 140) {
    return {
      label: context === 'after_meal' ? 'Controlled' : 'Optimal / Normal',
      color: STATUS_COLORS.healthy,
    };
  }
  if (sugar <= 199) {
    return { label: 'Slightly High • Watch', color: STATUS_COLORS.elevated };
  }
  return { label: 'High Sugar • Consult Doctor', color: STATUS_COLORS.high };
}

/**
 * Clean human-readable timing context label for blood sugar log rows.
 */
export function formatSugarContextLabel(context?: 'fasting' | 'after_meal' | 'random'): string {
  if (context === 'fasting') return 'Fasting';
  if (context === 'after_meal') return 'Post-Meal';
  return 'Random';
}

/**
 * Formats medication composition salts cleanly for the A4 table.
 */
export function formatMedicineComposition(med: Medicine): string {
  if (med.composition?.salts && med.composition.salts.length > 0) {
    return med.composition.salts
      .map((s) => `${s.name}${s.amount ? ` ${s.amount}` : ''}`.trim())
      .join(' + ');
  }
  if (med.genericName) return med.genericName;
  return '—';
}

/**
 * Formats medication schedule & frequency cleanly.
 */
export function formatMedicineTiming(med: Medicine): string {
  const parts: string[] = [];
  if (med.times && med.times.length > 0) {
    parts.push(med.times.join(', '));
  }
  if (med.usageTiming) {
    parts.push(med.usageTiming);
  } else if (med.days && med.days.length > 0 && med.days[0].toLowerCase() !== 'daily') {
    parts.push(med.days.join(', '));
  }
  return parts.length > 0 ? parts.join(' • ') : 'As prescribed';
}

/**
 * Resolves the best available emergency contact string for Section 1 (returns null if none set).
 */
export function resolveEmergencyContactLabel(
  activeMember: Member,
  allMembers: Member[]
): string | null {
  const memberEc = activeMember.emergencyContact;
  if (memberEc?.phone?.trim()) {
    const cleanName = memberEc.name?.trim() || 'Emergency Contact';
    return `${cleanName} (${memberEc.phone.trim()})`;
  }

  try {
    const saved = localStorage.getItem('meditree_active_emergency_contact');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.phone?.trim() && !String(parsed.phone).includes('98765 43210')) {
        const cleanName = String(parsed.name || 'Family Contact').replace(/\s*\(Family Manager\)/i, '').trim();
        return `${cleanName} (${String(parsed.phone).trim()})`;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const managerWithPhone = allMembers.find((m) => m.emergencyContact?.phone?.trim());
  if (managerWithPhone?.emergencyContact?.phone?.trim()) {
    const cleanName = managerWithPhone.emergencyContact.name?.trim() || managerWithPhone.name;
    return `${cleanName} (${managerWithPhone.emergencyContact.phone.trim()})`;
  }

  return null;
}

/**
 * Filters readings by selected days window and returns sorted newest-first.
 */
export function filterReadingsByWindow(readings: Reading[], daysRange: ReportDaysRange): Reading[] {
  const nowMs = Date.now();
  const filtered = readings.filter((r) => {
    if (daysRange === 'all') return true;
    const daysNum = Number(daysRange);
    const ts = new Date(r.takenAt).getTime();
    if (Number.isNaN(ts)) return false;
    return nowMs - ts <= daysNum * 86400000;
  });

  return [...filtered].sort(
    (a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()
  );
}

let cachedFontEmbedCss: string | null = null;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Fetches Google Fonts CSS via CORS and inlines referenced woff2 font files as data URLs
 * so html-to-image can pass `fontEmbedCSS` directly and never inspect cross-origin
 * `document.styleSheets[i].cssRules` (which throws SecurityError in Chrome/Safari).
 */
export async function getSafeFontEmbedCss(): Promise<string> {
  if (cachedFontEmbedCss !== null) return cachedFontEmbedCss;

  try {
    const fontLink = document.querySelector<HTMLLinkElement>(
      'link[rel="stylesheet"][href*="fonts.googleapis.com"]'
    );
    const href =
      fontLink?.href ||
      'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap';

    const res = await fetch(href, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) {
      cachedFontEmbedCss = '';
      return '';
    }

    let cssText = await res.text();
    const urlMatches = Array.from(cssText.matchAll(/url\((['"]?)(https:\/\/[^)'"]+)\1\)/g));
    const uniqueUrls = Array.from(new Set(urlMatches.map((m) => m[2])));

    const dataUrlMap = new Map<string, string>();
    await Promise.all(
      uniqueUrls.map(async (fontUrl) => {
        try {
          const fRes = await fetch(fontUrl, { mode: 'cors', credentials: 'omit' });
          if (!fRes.ok) return;
          const blob = await fRes.blob();
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl) dataUrlMap.set(fontUrl, dataUrl);
        } catch {
          // Ignore individual font subset fetch failures
        }
      })
    );

    dataUrlMap.forEach((dataUrl, origUrl) => {
      cssText = cssText.split(origUrl).join(dataUrl);
    });

    cachedFontEmbedCss = cssText;
    return cssText;
  } catch {
    // Graceful offline fallback: empty string skips cross-origin CSSStyleSheet traversal
    cachedFontEmbedCss = '';
    return '';
  }
}

/**
 * Captures the white A4 printable report DOM node into a crisp, multi-page A4 portrait PDF
 * with smart row/section break avoidance (never slices a card or table row across pages).
 */
export async function exportElementToA4Pdf(
  element: HTMLElement,
  baseFileName: string,
  options?: { autoDownload?: boolean; docId?: string; generatedDate?: string }
): Promise<{ blob: Blob; fileName: string }> {
  const fileName = `${baseFileName}.pdf`;

  // 1. Wait for web fonts & all embedded images to settle
  if ('fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }
  const imgs = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
        setTimeout(resolve, 1500);
      });
    })
  );

  // Small frame settle
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 60)));

  const domWidth = element.scrollWidth || element.offsetWidth || 820;
  const domHeight = element.scrollHeight || element.offsetHeight || 1100;
  const pixelRatio = 2.5;

  // 2. Measure atomic non-splittable DOM blocks before rasterization
  const rootRect = element.getBoundingClientRect();
  const atomicNodes = Array.from(
    element.querySelectorAll<HTMLElement>('[data-pdf-block="true"], tbody tr')
  );
  const atomicBoxes = atomicNodes
    .map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        top: Math.max(0, rect.top - rootRect.top),
        bottom: Math.max(0, rect.bottom - rootRect.top),
      };
    })
    .filter((b) => b.bottom > b.top + 4)
    .sort((a, b) => a.top - b.top);

  // 3. Render DOM to high-DPI canvas via html-to-image (with CORS-safe fontEmbedCSS)
  const fontEmbedCSS = await getSafeFontEmbedCss();
  const fullCanvas = await htmlToImage.toCanvas(element, {
    pixelRatio,
    width: domWidth,
    height: domHeight,
    backgroundColor: '#FFFFFF',
    cacheBust: true,
    fontEmbedCSS,
    style: {
      position: 'static',
      left: '0',
      top: '0',
      margin: '0',
      opacity: '1',
      visibility: 'visible',
      boxShadow: 'none',
      borderRadius: '0',
      transform: 'none',
    },
  });

  // 4. Compute smart A4 page slices (A4: 210mm x 297mm, margins: 9mm left/right, 9mm top, 12mm bottom)
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const marginX = 9;
  const marginTop = 9;
  const marginBottom = 13;
  const usableWidthMm = 210 - marginX * 2; // 192mm
  const usableHeightMm = 297 - marginTop - marginBottom; // 275mm

  const pxPerMm = domWidth / usableWidthMm;
  const maxPageDomHeight = usableHeightMm * pxPerMm;

  const slices: Array<{ startY: number; endY: number }> = [];
  let cursorY = 0;

  while (cursorY < domHeight - 2) {
    let targetEndY = Math.min(domHeight, cursorY + maxPageDomHeight);

    // If not at document end, avoid cutting across any atomic card or table row
    if (targetEndY < domHeight) {
      for (const box of atomicBoxes) {
        const boxHeight = box.bottom - box.top;
        // Only pull page break up if the block actually fits on a single page
        if (
          box.top < targetEndY &&
          box.bottom > targetEndY &&
          boxHeight < maxPageDomHeight * 0.85 &&
          box.top > cursorY + 40
        ) {
          targetEndY = Math.max(cursorY + 40, box.top - 4);
          break;
        }
      }
    }

    // Safety guard against zero-progress loop
    if (targetEndY <= cursorY + 10) {
      targetEndY = Math.min(domHeight, cursorY + maxPageDomHeight);
    }

    slices.push({ startY: cursorY, endY: targetEndY });
    cursorY = targetEndY;
  }

  const totalPages = Math.max(1, slices.length);

  // 5. Stamp each high-DPI slice cleanly onto its A4 page
  slices.forEach((slice, idx) => {
    if (idx > 0) {
      pdf.addPage();
    }

    const srcY = Math.round(slice.startY * pixelRatio);
    const srcH = Math.max(1, Math.round((slice.endY - slice.startY) * pixelRatio));
    const clampedH = Math.min(srcH, fullCanvas.height - srcY);

    if (clampedH > 0) {
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = fullCanvas.width;
      pageCanvas.height = clampedH;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          fullCanvas,
          0,
          srcY,
          fullCanvas.width,
          clampedH,
          0,
          0,
          fullCanvas.width,
          clampedH
        );
      }

      const sliceDomH = clampedH / pixelRatio;
      const sliceHeightMm = sliceDomH / pxPerMm;
      const imgData = pageCanvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(imgData, 'JPEG', marginX, marginTop, usableWidthMm, sliceHeightMm, undefined, 'FAST');
    }

    // Crisp vector page footer on every page
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    const footerMeta = [
      options?.docId ? `Document ID: ${options.docId}` : null,
      options?.generatedDate ? `Generated ${options.generatedDate}` : null,
      'pehlecure.com',
    ]
      .filter(Boolean)
      .join('  •  ');
    pdf.text(footerMeta, marginX, 290.5);
    pdf.text(`Page ${idx + 1} of ${totalPages}`, 210 - marginX, 290.5, { align: 'right' });
  });

  const blob = pdf.output('blob');

  if (options?.autoDownload !== false) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { blob, fileName };
}
