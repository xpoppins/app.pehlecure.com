/**
 * =============================================================================
 * pehleCURE — Fullscreen Report Viewer Modal (Images + PDFs, Offline-Ready)
 * =============================================================================
 *
 * WHAT THIS COMPONENT DOES:
 *   Renders a saved prescription photo or lab report PDF inside a clean Apple
 *   Health modal using an in-memory `Blob` URL (works 100% offline!).
 *
 * KEY FEATURES & SAFETY GUARDS:
 *   1. Automatic Memory Cleanup: Creates `URL.createObjectURL(blob)` inside
 *      `useEffect` and ALWAYS revokes it on close/unmount so browser memory
 *      never leaks even after viewing dozens of scans.
 *   2. Image Inspection Tools: Zoom in/out (`50%`–`250%`) and 90° rotation for
 *      sideways phone photos of prescriptions.
 *   3. Safe Download & Print: Uses temporary `<a download>` and a hidden print
 *      iframe — NEVER uses `window.open` or `window.alert`.
 */

import {
  CheckCircle2,
  Download,
  FileText,
  Printer,
  RotateCw,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { ReportRecord } from '../api/reportsApi';
import { usePreferences } from '../context/PreferencesContext';
import { useBackDismiss } from '../utils/backNavigation';
import { formatBytes } from '../utils/fileCompressor';

interface ReportViewerModalProps {
  report: ReportRecord;
  blob: Blob;
  mimeType: string;
  isOfflineCached: boolean;
  onClose: () => void;
  onDownload: (report: ReportRecord, blob: Blob) => void;
  onShare: (report: ReportRecord, blob: Blob) => void;
}

export const ReportViewerModal: React.FC<ReportViewerModalProps> = ({
  report,
  blob,
  mimeType,
  isOfflineCached,
  onClose,
  onDownload,
  onShare,
}) => {
  const { language } = usePreferences();
  useBackDismiss(true, onClose);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);

  // Two-finger pinch-to-zoom & double-tap zoom tracking strictly inside ReportViewerModal
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(100);
  const lastImgTapAtRef = useRef<number>(0);

  const getTouchDistance = (touches: React.TouchList): number => {
    if (touches.length < 2) return 0;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleImageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(e.touches);
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleImageTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dist = getTouchDistance(e.touches);
      if (dist > 0) {
        const ratio = dist / pinchStartDistRef.current;
        const nextZoom = Math.round(Math.min(300, Math.max(50, pinchStartZoomRef.current * ratio)));
        setZoom(nextZoom);
      }
    }
  };

  const handleImageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (e.touches.length === 0 && e.changedTouches.length === 1) {
      const now = Date.now();
      if (now - lastImgTapAtRef.current <= 280) {
        setZoom((z) => (z > 125 ? 100 : 200));
        lastImgTapAtRef.current = 0;
      } else {
        lastImgTapAtRef.current = now;
      }
    }
  };

  const isPdf =
    mimeType.toLowerCase().includes('pdf') || report.ext.toLowerCase() === 'pdf';

  // Create and deterministically revoke the Blob URL on unmount or blob change
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  // Allow closing with Escape key for accessibility
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  /**
   * Prints the currently viewed image or PDF cleanly using an invisible iframe
   * (works inside iframes without relying on `window.open`).
   */
  const handlePrint = () => {
    if (!objectUrl) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';

    if (isPdf) {
      iframe.src = objectUrl;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          // Some browsers block cross-frame PDF printing; download stays available
        }
        setTimeout(() => iframe.remove(), 4000);
      };
      document.body.appendChild(iframe);
      return;
    }

    // For images, render a clean A4-centered page inside the hidden iframe
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><title>${report.title.replace(/</g, '&lt;')}</title>
      <style>
        body { margin: 0; padding: 16px; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #fff; }
        img { max-width: 100%; max-height: 96vh; object-fit: contain; }
      </style></head><body><img src="${objectUrl}" /></body></html>`);
    doc.close();
    const img = doc.querySelector('img');
    const trigger = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 2500);
    };
    if (img && !img.complete) {
      img.onload = trigger;
    } else {
      setTimeout(trigger, 150);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-viewer-title"
      onClick={onClose}
      className="fixed inset-0 z-60 flex items-center justify-center p-0 sm:p-5 bg-black/80 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[100dvh] sm:h-[92vh] rounded-none sm:rounded-[24px] bg-white dark:bg-[#0A0A0A] border-0 sm:border border-slate-900/10 dark:border-[#1F1F1F] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-900/[0.07] dark:border-[#1F1F1F] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0A0A0A]">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7F5] dark:bg-teal-950/60 text-[#0D9488] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="report-viewer-title"
                className="text-base sm:text-lg font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading truncate"
              >
                {report.title}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] dark:text-[#A1A1AA]">
                <span className="font-semibold text-[#0E1B2C] dark:text-[#E2E8F0]">
                  {report.memberName}
                </span>
                {report.labOrDoctor && (
                  <>
                    <span>•</span>
                    <span>{report.labOrDoctor}</span>
                  </>
                )}
                <span>•</span>
                <span className="tabular-nums">{report.reportDate}</span>
                <span>•</span>
                <span className="tabular-nums">{formatBytes(report.sizeBytes)}</span>
                {isOfflineCached && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]">
                    <CheckCircle2 className="w-3 h-3" />
                    {language === 'hi' ? 'ऑफ़लाइन तैयार' : 'Offline Ready'}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isPdf && (
              <div className="flex items-center gap-0.5 sm:gap-1 mr-1 px-1.5 sm:px-2 py-1 rounded-xl bg-[#F2F2F7] dark:bg-[#141416] border border-slate-900/[0.06] dark:border-[#242428]">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(50, z - 25))}
                  className="p-1.5 rounded-lg text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer"
                  title="Zoom Out"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(100);
                    setRotation(0);
                  }}
                  className="px-1 sm:px-1.5 text-xs font-bold tabular-nums text-[#0E1B2C] dark:text-[#F8FAFC] cursor-pointer"
                  title="Reset Zoom"
                >
                  {zoom}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(300, z + 25))}
                  className="p-1.5 rounded-lg text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer"
                  title="Zoom In"
                  aria-label="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-1.5 rounded-lg text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white cursor-pointer"
                  title="Rotate 90°"
                  aria-label="Rotate image"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onDownload(report, blob)}
              className="px-3 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'डाउनलोड' : 'Download'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-900/[0.08] dark:border-[#242428] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:border-[#0D9488] transition-colors"
              title={language === 'hi' ? 'प्रिंट करें' : 'Print'}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {language === 'hi' ? 'प्रिंट' : 'Print'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onShare(report, blob)}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-900/[0.08] dark:border-[#242428] text-[#0E1B2C] dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:border-[#0D9488] transition-colors"
              title={language === 'hi' ? 'शेयर करें' : 'Share'}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {language === 'hi' ? 'शेयर' : 'Share'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#475569] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Close viewer"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* Main Document Canvas Stage (Zoom & pan explicitly enabled ONLY here) */}
        <div
          data-allow-zoom="true"
          className="flex-1 bg-[#F2F2F7] dark:bg-black overflow-auto flex items-center justify-center p-3 sm:p-6"
        >
          {!objectUrl ? (
            <div className="text-sm text-[#64748B] dark:text-[#A1A1AA]">
              {language === 'hi' ? 'दस्तावेज़ लोड हो रहा है...' : 'Preparing document...'}
            </div>
          ) : isPdf ? (
            <div className="w-full h-full flex flex-col gap-3">
              <iframe
                src={objectUrl}
                title={report.title}
                className="w-full flex-1 rounded-2xl bg-white border border-slate-900/10 dark:border-[#222224]"
              />
              <p className="text-center text-xs text-[#64748B] dark:text-[#A1A1AA]">
                {language === 'hi'
                  ? 'यदि मोबाइल ब्राउज़र में PDF दिखाई न दे, तो ऊपर "डाउनलोड" बटन दबाएं।'
                  : 'If your mobile browser hides inline PDFs, tap Download above to open it directly.'}
              </p>
            </div>
          ) : (
            <div
              onTouchStart={handleImageTouchStart}
              onTouchMove={handleImageTouchMove}
              onTouchEnd={handleImageTouchEnd}
              className="w-full h-full overflow-auto flex items-center justify-center"
            >
              <img
                src={objectUrl}
                alt={report.title}
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                  transformOrigin: 'center center',
                }}
                className="max-w-full max-h-full object-contain rounded-xl shadow-lg bg-white transition-transform duration-150"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
