import * as htmlToImage from 'html-to-image';
import { Medicine, Reading } from '../types';
import { getSafeFontEmbedCss } from './vitalsReportHelpers';

/**
 * Generates sanitized 4:5 Report Card PNG filename:
 * Example: "Rakesh Kumar" -> "Rakesh_Kumar_pehleCURE-reportCard.png"
 */
export function getReportCardFilename(memberName?: string): string {
  const safeName = (memberName || 'Member')
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '_');
  return `${safeName || 'Member'}_pehleCURE-reportCard.png`;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readStoredMemberDays(memberId?: string): string[] {
  if (!memberId) return [];
  try {
    const raw = localStorage.getItem(`fht_streak_days_${memberId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Computes the member's active 7-day cycle streak (Monday -> Sunday) using the
 * exact same activity sources as the Summary page (readings + medicine check-ins + stored streak days).
 */
export function computeMemberWeeklyStreak(
  memberId: string | undefined,
  readings: Reading[],
  medicines: Medicine[]
): number {
  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const activeDates = new Set<string>(readStoredMemberDays(memberId));

  readings.forEach((r) => {
    if (!r.takenAt) return;
    const d = new Date(r.takenAt);
    if (!Number.isNaN(d.getTime())) {
      activeDates.add(toLocalDateKey(d));
    }
  });

  if (medicines.some((m) => m.takenToday)) {
    activeDates.add(todayKey);
  }

  const todayIndex = (today.getDay() + 6) % 7;
  const monday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - todayIndex
  );

  let weeklyCompleted = 0;
  for (let i = 0; i < 7; i += 1) {
    const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    if (activeDates.has(toLocalDateKey(dayDate))) {
      weeklyCompleted += 1;
    }
  }
  return weeklyCompleted;
}

/**
 * Captures the fixed 540x675 ShareableReportCard DOM node at 2x pixel ratio
 * into a crisp 1080x1350px (4:5 portrait) Retina PNG Blob.
 */
export async function generateReportCardPngBlob(element: HTMLElement): Promise<Blob> {
  // Wait for Plus Jakarta Sans & Atkinson Hyperlegible fonts
  if ('fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  // Wait for embedded brand logo / avatar images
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

  // Allow browser layout/paint to settle
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 60)));

  const fontEmbedCSS = await getSafeFontEmbedCss();

  const blob = await htmlToImage.toBlob(element, {
    pixelRatio: 2, // 540x675 logical -> 1080x1350px Retina PNG
    width: 540,
    height: 675,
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
      transform: 'none',
      borderRadius: '0',
      boxShadow: 'none',
    },
  });

  if (!blob) {
    throw new Error('Failed to render 4:5 report card PNG image');
  }
  return blob;
}

export interface ShareReportCardResult {
  method: 'shared' | 'downloaded' | 'cancelled';
  fileName: string;
  copiedToClipboard: boolean;
}

/**
 * Generates and shares the 1080x1350px 4:5 Report Card PNG via native Share Sheet
 * (WhatsApp, Telegram, Messages, Email, etc.), with clean 1-tap download + clipboard
 * fallback on desktop browsers. Never uses window.alert or window.open.
 */
export async function shareOrDownloadReportCard(params: {
  element: HTMLElement;
  memberName: string;
  windowLabel: string;
  summaryText: string;
}): Promise<ShareReportCardResult> {
  const { element, memberName, windowLabel, summaryText } = params;
  const fileName = getReportCardFilename(memberName);
  const blob = await generateReportCardPngBlob(element);
  const imageFile = new File([blob], fileName, { type: 'image/png' });

  // 1. Mobile PWA / Safari / Chrome Share Sheet (actual PNG image file)
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [imageFile] })
  ) {
    try {
      await navigator.share({
        files: [imageFile],
        title: `pehleCURE Report Card — ${memberName} (${windowLabel})`,
        text: summaryText,
      });
      return { method: 'shared', fileName, copiedToClipboard: false };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { method: 'cancelled', fileName, copiedToClipboard: false };
      }
      // Fall through to clean 1-tap download on unexpected share error
    }
  }

  // 2. Desktop / Unsupported Browser Fallback: 1-tap PNG file download + clipboard copy
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1200);

  let copiedToClipboard = false;
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof (window as any).ClipboardItem === 'function'
    ) {
      const ClipboardItemCtor = (window as any).ClipboardItem;
      await navigator.clipboard.write([new ClipboardItemCtor({ 'image/png': blob })]);
      copiedToClipboard = true;
    } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(summaryText);
      copiedToClipboard = true;
    }
  } catch {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        copiedToClipboard = true;
      }
    } catch {
      copiedToClipboard = false;
    }
  }

  return { method: 'downloaded', fileName, copiedToClipboard };
}
