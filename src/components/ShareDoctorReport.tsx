import { Activity, Calendar, Download, Heart, Loader2, Printer, Scale, Share2, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { Member, Medicine, Reading } from '../types';
import {
  computeAgeYears,
  computeAsianBmi,
  exportElementToA4Pdf,
  filterReadingsByWindow,
  formatClinicalDate,
  formatDobDisplay,
  formatLogTimestamp,
  formatMedicineComposition,
  formatMedicineTiming,
  formatSugarContextLabel,
  generateDocumentId,
  getBpClinicalStatus,
  getSugarClinicalStatus,
  getVitalsReportFilename,
  getWindowMetadata,
  ReportDaysRange,
  resolveEmergencyContactLabel,
} from '../utils/vitalsReportHelpers';
import { useBackDismiss } from '../utils/backNavigation';
import { shareOrDownloadReportCard } from '../utils/shareReportCard';
import {
  BpTrendChartSvg,
  GlucoseTrendChartSvg,
  MetricSparklineSvg,
} from './ClinicalReportCharts';
import { MemberAvatar } from './MemberAvatar';
import { ShareableReportCard } from './ShareableReportCard';

interface ShareDoctorReportProps {
  member: Member;
  readings: Reading[];
  medicines: Medicine[];
  onClose: () => void;
  initialDaysRange?: ReportDaysRange;
}

const HEADING_FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
const BODY_FONT = "'Atkinson Hyperlegible', 'Plus Jakarta Sans', -apple-system, sans-serif";

export const ShareDoctorReport: React.FC<ShareDoctorReportProps> = ({
  member,
  readings,
  medicines,
  onClose,
  initialDaysRange = '30',
}) => {
  const { members, family } = useAuth();
  const { language } = usePreferences();
  useBackDismiss(true, onClose);

  const [daysRange, setDaysRange] = useState<ReportDaysRange>(initialDaysRange);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const offscreenPdfRef = useRef<HTMLDivElement | null>(null);
  const shareCardRef = useRef<HTMLDivElement | null>(null);
  const generatedAt = useMemo(() => new Date(), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Filter readings by selected days range (sorted newest-first)
  const filteredReadings = useMemo(
    () => filterReadingsByWindow(readings, daysRange),
    [readings, daysRange]
  );

  const bpReadings = useMemo(
    () => filteredReadings.filter((r) => r.type === 'bp'),
    [filteredReadings]
  );
  const sugarReadings = useMemo(
    () => filteredReadings.filter((r) => r.type === 'sugar'),
    [filteredReadings]
  );
  const weightReadings = useMemo(
    () => filteredReadings.filter((r) => r.type === 'weight'),
    [filteredReadings]
  );

  const bpChronological = useMemo(() => [...bpReadings].reverse(), [bpReadings]);

  const avgSys = bpReadings.length
    ? Math.round(bpReadings.reduce((s, r) => s + (r.systolic || 0), 0) / bpReadings.length)
    : null;
  const avgDia = bpReadings.length
    ? Math.round(bpReadings.reduce((s, r) => s + (r.diastolic || 0), 0) / bpReadings.length)
    : null;
  const bpAvgStatus = getBpClinicalStatus(avgSys, avgDia);

  const fastingSugars = useMemo(
    () => sugarReadings.filter((r) => r.sugarContext === 'fasting'),
    [sugarReadings]
  );
  const avgFasting = fastingSugars.length
    ? Math.round(fastingSugars.reduce((s, r) => s + (r.sugar || 0), 0) / fastingSugars.length)
    : null;
  const fastingAvgStatus = getSugarClinicalStatus(avgFasting, 'fasting');

  const postMealSugars = useMemo(
    () => sugarReadings.filter((r) => r.sugarContext === 'after_meal'),
    [sugarReadings]
  );
  const avgPostMeal = postMealSugars.length
    ? Math.round(postMealSugars.reduce((s, r) => s + (r.sugar || 0), 0) / postMealSugars.length)
    : null;
  const postMealAvgStatus = getSugarClinicalStatus(avgPostMeal, 'after_meal');

  const randomSugars = useMemo(
    () => sugarReadings.filter((r) => r.sugarContext === 'random' || !r.sugarContext),
    [sugarReadings]
  );
  const avgRandom = randomSugars.length
    ? Math.round(randomSugars.reduce((s, r) => s + (r.sugar || 0), 0) / randomSugars.length)
    : null;
  const randomAvgStatus = getSugarClinicalStatus(avgRandom, 'random');

  const latestWeight =
    weightReadings.length > 0 && typeof weightReadings[0].weightKg === 'number'
      ? weightReadings[0].weightKg
      : null;

  const allWeightReadings = useMemo(
    () =>
      [...readings]
        .filter((r) => r.type === 'weight' && typeof r.weightKg === 'number')
        .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()),
    [readings]
  );
  const latestWeightOverall = latestWeight ?? (allWeightReadings[0]?.weightKg ?? null);
  const weightBmiCard = computeAsianBmi(latestWeight, member.heightCm);
  const patientHeaderBmi = computeAsianBmi(latestWeightOverall, member.heightCm);

  // Clean metadata for both modal & exported A4 PDF
  const windowLabel = daysRange === 'all' ? 'All Time' : `Past ${daysRange} Days`;
  const formattedDate = formatClinicalDate(generatedAt);
  const docId = generateDocumentId(member.id, generatedAt);
  const windowMeta = getWindowMetadata(daysRange, generatedAt);
  const baseFileName = getVitalsReportFilename(member.name);
  const ageYears = computeAgeYears(member.dob);
  const formattedDob = formatDobDisplay(member.dob);
  const genderLabel = member.gender
    ? member.gender.charAt(0).toUpperCase() + member.gender.slice(1)
    : 'Not specified';
  const emergencyLabel = useMemo(
    () => resolveEmergencyContactLabel(member, members),
    [member, members]
  );

  // Direct 1-click download of the redesigned A4 clinical PDF (`<member_name>_pehleCURE-vitalsReport.pdf`)
  const handleExportPdf = async () => {
    if (!offscreenPdfRef.current || exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportElementToA4Pdf(offscreenPdfRef.current, baseFileName, {
        autoDownload: true,
        docId,
        generatedDate: formattedDate,
      });
      showNotice(
        language === 'hi'
          ? `PDF डाउनलोड हो गया: ${baseFileName}.pdf`
          : `Downloaded ${baseFileName}.pdf`
      );
    } catch (err) {
      console.error('Error exporting A4 clinical PDF:', err);
      handlePrintA4();
    } finally {
      setExportingPdf(false);
    }
  };

  // Native vector print of the redesigned A4 clinical layout (sets filename cleanly for Save as PDF)
  const handlePrintA4 = () => {
    if (!offscreenPdfRef.current) return;

    const previousTitle = document.title;
    document.title = baseFileName;
    const restoreTitle = () => {
      document.title = previousTitle;
    };

    const printFrame = document.createElement('iframe');
    printFrame.setAttribute(
      'style',
      'position:fixed;visibility:hidden;width:0;height:0;border:0;right:0;bottom:0;'
    );
    document.body.appendChild(printFrame);

    const frameDoc = printFrame.contentWindow?.document || printFrame.contentDocument;
    if (!frameDoc) {
      window.addEventListener('afterprint', restoreTitle, { once: true });
      window.print();
      setTimeout(restoreTitle, 3000);
      return;
    }

    const headStyles = Array.from(
      document.querySelectorAll('link[rel="stylesheet"], style')
    )
      .map((node) => node.outerHTML)
      .join('\n');

    frameDoc.open();
    frameDoc.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${baseFileName}</title>
  ${headStyles}
  <style>
    @page {
      size: A4 portrait;
      margin: 9mm 10mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #FFFFFF !important;
      color: #0E1B2C !important;
      font-size: 16px !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    #pehleCURE-a4-pdf-export {
      position: static !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      min-width: 0 !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      z-index: auto !important;
      pointer-events: auto !important;
      background: #FFFFFF !important;
      color: #0E1B2C !important;
    }
    [data-pdf-block="true"] {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table {
      width: 100% !important;
      border-collapse: collapse !important;
      page-break-inside: auto;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  ${offscreenPdfRef.current.outerHTML}
</body>
</html>`);
    frameDoc.close();

    setTimeout(() => {
      try {
        const fw = printFrame.contentWindow;
        if (fw) {
          fw.addEventListener('afterprint', restoreTitle, { once: true });
          fw.focus();
          fw.print();
        } else {
          window.print();
        }
      } catch {
        window.print();
      } finally {
        setTimeout(() => {
          restoreTitle();
          if (document.body.contains(printFrame)) {
            document.body.removeChild(printFrame);
          }
        }, 2500);
      }
    }, 320);
  };

  // Generate & share high-res 1080x1350px (4:5) Family Health Report Card PNG
  const handleShare = async () => {
    if (!shareCardRef.current || sharing) return;
    setSharing(true);

    // Privacy-safe family sharing text (excludes medications, phone numbers, and emails)
    const summaryText = [
      `pehleCURE Family Health Report Card — ${member.name} (${member.relation})`,
      `Window: ${windowLabel} (${formattedDate})`,
      `BP Avg: ${avgSys && avgDia ? `${avgSys}/${avgDia} mmHg` : '—'} (${bpReadings.length} logs)`,
      `Fasting Sugar Avg: ${avgFasting !== null ? `${avgFasting} mg/dL` : '—'}`,
      avgPostMeal !== null
        ? `Post-Meal Sugar Avg: ${avgPostMeal} mg/dL`
        : avgRandom !== null
        ? `Random Sugar Avg: ${avgRandom} mg/dL`
        : `Post-Meal Sugar Avg: —`,
      `Weight: ${latestWeightOverall !== null ? `${latestWeightOverall} kg` : '—'}`,
      `For tracking & awareness only. Not medical advice. — pehlecure.com`,
    ].join('\n');

    try {
      const result = await shareOrDownloadReportCard({
        element: shareCardRef.current,
        memberName: member.name,
        windowLabel,
        summaryText,
      });

      if (result.method === 'shared') {
        showNotice(
          language === 'hi'
            ? 'रिपोर्ट कार्ड इमेज शेयर हो गई'
            : 'Report card image shared!'
        );
      } else if (result.method === 'downloaded') {
        showNotice(
          result.copiedToClipboard
            ? language === 'hi'
              ? `रिपोर्ट कार्ड डाउनलोड हो गया (${result.fileName}) और क्लिपबोर्ड पर कॉपी हो गया`
              : `Downloaded ${result.fileName} & copied to clipboard`
            : language === 'hi'
            ? `रिपोर्ट कार्ड डाउनलोड हो गया: ${result.fileName}`
            : `Downloaded ${result.fileName}`
        );
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Error generating shareable report card PNG:', err);
        showNotice(
          language === 'hi'
            ? 'रिपोर्ट कार्ड बनाने में समस्या आई'
            : 'Could not generate report card right now'
        );
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto"
    >
      {/* =================================================================
          ORIGINAL ON-SCREEN WEBSITE MODAL DESIGN (100% PRESERVED)
         ================================================================= */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white dark:bg-[#0D0D0D] rounded-t-[28px] md:rounded-[24px] border border-slate-900/[0.08] dark:border-[#222224] shadow-2xl p-4 sm:p-5 md:p-7 pb-safe relative md:my-auto max-h-[92dvh] md:max-h-[90vh] overflow-y-auto"
      >
        {/* Actions bar */}
        <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-900/[0.07] dark:border-[#222224] no-print">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-[#0E1B2C] dark:bg-white text-white dark:text-[#0E1B2C] text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {exportingPdf
                  ? language === 'hi'
                    ? 'पीडीएफ तैयार हो रहा है...'
                    : 'Generating PDF...'
                  : language === 'hi'
                  ? 'प्रिंट / पीडीएफ (Export PDF)'
                  : 'Export PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={sharing}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {sharing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              <span>
                {sharing
                  ? language === 'hi'
                    ? 'कार्ड तैयार हो रहा है...'
                    : 'Generating Card...'
                  : language === 'hi'
                  ? 'रिपोर्ट कार्ड शेयर करें'
                  : 'Share Report Card'}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePrintA4}
              title="Print A4 Clinical Report"
              className="min-h-[44px] py-2 px-3 rounded-xl bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-slate-200/80 dark:hover:bg-[#262629] text-[#0E1B2C] dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'hi' ? 'प्रिंट' : 'Print'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            className="w-10 h-10 rounded-full bg-[#F2F2F7] dark:bg-[#1A1A1C] hover:bg-slate-200/80 dark:hover:bg-[#262629] flex items-center justify-center text-[#0E1B2C] dark:text-slate-100 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quiet inline feedback notice (no window.alert) */}
        {notice && (
          <div className="mb-4 px-3.5 py-2 rounded-xl bg-[#E6F7F5] dark:bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#14B8A6] text-xs font-semibold no-print">
            {notice}
          </div>
        )}

        {/* TIME RANGE SELECTOR */}
        <div className="mb-5 p-3 rounded-2xl bg-[#F2F2F7] dark:bg-black border border-slate-900/[0.06] dark:border-[#222224] flex items-center justify-between gap-2 flex-wrap no-print">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" />
            <span className="text-xs font-bold text-[#0E1B2C] dark:text-slate-100">
              {language === 'hi' ? 'समय अवधि चुनें:' : 'Select Time Range:'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: '7', label: '7 Days' },
                { id: '15', label: '15 Days' },
                { id: '30', label: '30 Days' },
                { id: '90', label: '90 Days' },
                { id: 'all', label: 'All Time' },
              ] as Array<{ id: ReportDaysRange; label: string }>
            ).map((range) => (
              <button
                key={range.id}
                type="button"
                onClick={() => setDaysRange(range.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  daysRange === range.id
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'bg-white dark:bg-[#0D0D0D] text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white border border-slate-900/[0.07] dark:border-[#222224]'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
        </div>

        {/* CLINICAL DOCTOR REPORT BODY (ORIGINAL ON-SCREEN PREVIEW) */}
        <div className="space-y-5 text-left" id="doctor-printable-area">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center text-[11px] font-bold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#14B8A6] bg-[#E6F7F5] dark:bg-[#14B8A6]/15 px-2.5 py-0.5 rounded-full">
                pehleCURE Vitals Report
              </span>
              <h2 className="text-2xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading tracking-[-0.02em] mt-1.5">
                {member.name}
              </h2>
              <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                {[
                  member.relation || null,
                  member.gender || null,
                  member.dob ? `Born ${formattedDob}` : null,
                  member.heightCm && member.heightCm > 0 ? `Height: ${member.heightCm} cm` : null,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </div>
            <div className="text-right text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] shrink-0 whitespace-nowrap tabular-nums">
              <p>Generated: {formattedDate}</p>
              <p className="text-[#0D9488] dark:text-[#14B8A6] font-bold">Window: {windowLabel}</p>
            </div>
          </div>

          {/* Vitals Averages Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {/* BP Average */}
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] dark:bg-[#EF4444]/10 border border-[#EF4444]/20 dark:border-[#EF4444]/25">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#DC2626] dark:text-[#F87171]">
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>BP Average</span>
              </div>
              <p className="text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading mt-1 tabular-nums">
                {avgSys ? `${avgSys}/${avgDia}` : 'N/A'}
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                  mmHg
                </span>
              </p>
              <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                {bpReadings.length} readings logged
              </p>
            </div>

            {/* Fasting Sugar Average */}
            <div className="p-3.5 rounded-2xl bg-[#E6F7F5] dark:bg-[#14B8A6]/10 border border-[#0D9488]/20 dark:border-[#14B8A6]/25">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D9488] dark:text-[#14B8A6]">
                <Activity className="w-3.5 h-3.5" />
                <span>Fasting Sugar</span>
              </div>
              <p className="text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading mt-1 tabular-nums">
                {avgFasting ? `${avgFasting}` : 'N/A'}
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                  mg/dL
                </span>
              </p>
              <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                Target: &lt; 100 mg/dL
              </p>
            </div>

            {/* Post Meal Sugar */}
            <div className="p-3.5 rounded-2xl bg-[#ECFDF5] dark:bg-[#10B981]/10 border border-[#10B981]/20 dark:border-[#10B981]/25">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#047857] dark:text-[#34D399]">
                <Activity className="w-3.5 h-3.5" />
                <span>Post-Meal Avg</span>
              </div>
              <p className="text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading mt-1 tabular-nums">
                {avgPostMeal ? `${avgPostMeal}` : 'N/A'}
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                  mg/dL
                </span>
              </p>
              <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                Target: &lt; 140 mg/dL
              </p>
            </div>

            {/* Random Sugar Average */}
            <div className="p-3.5 rounded-2xl bg-[#F5F3FF] dark:bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 dark:border-[#8B5CF6]/25">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6D28D9] dark:text-[#A78BFA]">
                <Activity className="w-3.5 h-3.5" />
                <span>Random Sugar</span>
              </div>
              <p className="text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading mt-1 tabular-nums">
                {avgRandom ? `${avgRandom}` : 'N/A'}
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                  mg/dL
                </span>
              </p>
              <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                Target: &lt; 140 mg/dL
              </p>
            </div>

            {/* Weight */}
            <div className="p-3.5 rounded-2xl bg-[#EFF6FF] dark:bg-[#3B82F6]/10 border border-[#3B82F6]/20 dark:border-[#3B82F6]/25">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                <Scale className="w-3.5 h-3.5" />
                <span>Latest Weight</span>
              </div>
              <p className="text-xl font-extrabold text-[#0E1B2C] dark:text-white font-heading mt-1 tabular-nums">
                {latestWeight ? `${latestWeight}` : 'N/A'}
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] ml-0.5">
                  kg
                </span>
              </p>
              <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                Total Logs: {filteredReadings.length}
              </p>
            </div>
          </div>

          {/* Documented Chronic Conditions */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              Documented Health Conditions
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {member.conditions.length ? (
                member.conditions.map((c) => (
                  <span
                    key={c}
                    className="px-2.5 py-1 rounded-lg bg-[#F2F2F7] dark:bg-black border border-slate-900/[0.07] dark:border-[#222224] text-xs font-bold text-[#0E1B2C] dark:text-slate-100"
                  >
                    {c}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                  Routine Monitoring (None recorded)
                </span>
              )}
            </div>
          </div>

          {/* Current Prescriptions & Medications */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-2">
              Current Medications &amp; Prescriptions
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {medicines.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] italic">
                  No active medications added.
                </p>
              ) : (
                medicines.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-black border border-slate-900/[0.07] dark:border-[#222224] flex items-center justify-between text-xs gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#0E1B2C] dark:text-white">{m.name}</span>{' '}
                      <span className="font-bold text-[#0D9488] dark:text-[#14B8A6]">
                        ({m.dose})
                      </span>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A1A1AA] truncate">
                        {m.instructions}
                      </p>
                    </div>
                    <span className="font-bold text-[#0E1B2C] dark:text-slate-200 tabular-nums shrink-0">
                      {m.times.join(', ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* SEPARATE TABLE 1: BLOOD PRESSURE READINGS */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#DC2626] dark:text-[#F87171] font-heading flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>1. Blood Pressure &amp; Heart Rate (Pulse) Log</span>
              </h4>
              <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                {bpReadings.length} readings
              </span>
            </div>

            <div className="rounded-2xl border border-slate-900/[0.07] dark:border-[#222224] overflow-x-auto text-xs">
              <table className="w-full min-w-[500px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#FEF2F2] dark:bg-[#EF4444]/10 text-[#B91C1C] dark:text-[#FCA5A5] font-bold text-[10.5px] uppercase tracking-wider">
                    <th className="p-2.5">Date &amp; Time</th>
                    <th className="p-2.5">Blood Pressure</th>
                    <th className="p-2.5">Pulse</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] dark:divide-[#222224] font-medium">
                  {bpReadings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-5 text-[#64748B] dark:text-[#A1A1AA]">
                        No blood pressure readings recorded in this window.
                      </td>
                    </tr>
                  ) : (
                    bpReadings.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                        <td className="p-2.5 text-[#0E1B2C] dark:text-slate-100 font-semibold whitespace-nowrap tabular-nums">
                          {new Date(r.takenAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="p-2.5 font-extrabold text-[#0E1B2C] dark:text-white whitespace-nowrap tabular-nums">
                          {r.systolic}/{r.diastolic}{' '}
                          <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                            mmHg
                          </span>
                        </td>
                        <td className="p-2.5 text-[#0E1B2C] dark:text-slate-200 font-semibold tabular-nums">
                          {r.pulse ? `${r.pulse} bpm` : '--'}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              r.status === 'green'
                                ? 'bg-[#DCFCE7] text-[#047857] dark:bg-[#10B981]/20 dark:text-[#34D399]'
                                : r.status === 'amber'
                                ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#F59E0B]/20 dark:text-[#FBBF24]'
                                : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-[#EF4444]/20 dark:text-[#F87171]'
                            }`}
                          >
                            {r.statusText ||
                              (r.status === 'green'
                                ? 'Normal'
                                : r.status === 'amber'
                                ? 'Elevated'
                                : 'High Alert')}
                          </span>
                        </td>
                        <td className="p-2.5 text-[#64748B] dark:text-[#A1A1AA] italic">
                          {r.note || '---'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* SEPARATE TABLE 2: BLOOD SUGAR (DIABETES) READINGS */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0D9488] dark:text-[#14B8A6] font-heading flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                <span>2. Blood Sugar (Diabetes) Monitoring Log</span>
              </h4>
              <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
                {sugarReadings.length} readings
              </span>
            </div>

            <div className="rounded-2xl border border-slate-900/[0.07] dark:border-[#222224] overflow-x-auto text-xs">
              <table className="w-full min-w-[500px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#E6F7F5] dark:bg-[#14B8A6]/10 text-[#0D9488] dark:text-[#14B8A6] font-bold text-[10.5px] uppercase tracking-wider">
                    <th className="p-2.5">Date &amp; Time</th>
                    <th className="p-2.5">Sugar Value</th>
                    <th className="p-2.5">Timing Context</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] dark:divide-[#222224] font-medium">
                  {sugarReadings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-5 text-[#64748B] dark:text-[#A1A1AA]">
                        No blood sugar readings recorded in this window.
                      </td>
                    </tr>
                  ) : (
                    sugarReadings.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                        <td className="p-2.5 text-[#0E1B2C] dark:text-slate-100 font-semibold whitespace-nowrap tabular-nums">
                          {new Date(r.takenAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="p-2.5 font-extrabold text-[#0E1B2C] dark:text-white whitespace-nowrap tabular-nums">
                          {r.sugar}{' '}
                          <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                            mg/dL
                          </span>
                        </td>
                        <td className="p-2.5 font-semibold text-[#0E1B2C] dark:text-slate-200 capitalize">
                          {r.sugarContext ? r.sugarContext.replace('_', ' ') : 'General / Random'}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              r.status === 'green'
                                ? 'bg-[#DCFCE7] text-[#047857] dark:bg-[#10B981]/20 dark:text-[#34D399]'
                                : r.status === 'amber'
                                ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#F59E0B]/20 dark:text-[#FBBF24]'
                                : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-[#EF4444]/20 dark:text-[#F87171]'
                            }`}
                          >
                            {r.statusText ||
                              (r.status === 'green'
                                ? 'Normal'
                                : r.status === 'amber'
                                ? 'Watch'
                                : 'High Alert')}
                          </span>
                        </td>
                        <td className="p-2.5 text-[#64748B] dark:text-[#A1A1AA] italic">
                          {r.note || '---'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Doctor Signature Area */}
          <div className="pt-4 border-t border-slate-900/[0.07] dark:border-[#222224] flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#A1A1AA]">
            <div>
              <p className="font-semibold text-[#0E1B2C] dark:text-slate-200">
                Recorded via pehleCURE Health Management.
              </p>
              <p className="text-[10px]">For self-tracking &amp; doctor consultation.</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#0E1B2C] dark:text-white">Doctor&apos;s Sign &amp; Date:</p>
              <p className="font-mono mt-1 text-[#94A3B8]">_________________________</p>
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================
          DEDICATED OFF-SCREEN A4 CLINICAL PDF TEMPLATE (EXPORT / PRINT ONLY)
          - Never visible on screen; ONLY rendered for downloaded/printed PDF!
          - Always crisp pure white #FFFFFF with official pehleCURE light logo
          - Colored Status Text ONLY (zero boxes/pills/borders around status)
         ================================================================= */}
      <div
        ref={offscreenPdfRef}
        id="pehleCURE-a4-pdf-export"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '820px',
          minWidth: '820px',
          maxWidth: '820px',
          boxSizing: 'border-box',
          backgroundColor: '#FFFFFF',
          color: '#0E1B2C',
          fontFamily: BODY_FONT,
          fontVariantNumeric: 'tabular-nums',
          zIndex: -9999,
          pointerEvents: 'none',
        }}
        className="bg-white text-[#0E1B2C] px-8 py-7 text-left"
      >
        {/* HEADER & OFFICIAL pehleCURE LETTERHEAD */}
        <div data-pdf-block="true">
          <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-3">
              <img
                src="/brand/mark-light.png"
                alt="pehleCURE Logo"
                referrerPolicy="no-referrer"
                className="w-[46px] h-[46px] object-contain shrink-0 block"
              />
              <div className="leading-tight">
                <div
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[27px] font-extrabold tracking-[-0.03em] leading-none flex items-baseline"
                >
                  <span className="text-[#09131C]">pehle</span>
                  <span className="text-[#10B09B]">CURE</span>
                </div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9.5px] font-semibold tracking-[0.09em] text-[#475569] uppercase mt-1"
                >
                  DIGITAL FAMILY HEALTH VAULT • CLINICAL SUMMARY REPORT
                </p>
              </div>
            </div>

            <div className="text-right text-[10px] leading-[1.6] text-[#334155] shrink-0">
              <div>
                <span className="font-bold text-[#0E1B2C]">DOCUMENT ID:</span>{' '}
                <span>{docId}</span>
              </div>
              <div>
                <span className="font-bold text-[#0E1B2C]">DATE GENERATED:</span>{' '}
                <span>{formattedDate}</span>
              </div>
              <div>
                <span className="font-bold text-[#0E1B2C]">REPORTING WINDOW:</span>{' '}
                <span>{windowMeta.headerRangeText}</span>
              </div>
            </div>
          </div>

          <div className="pt-3.5 pb-3 border-b-[2.5px] border-[#14B8A6]">
            <h1
              style={{ fontFamily: HEADING_FONT }}
              className="text-[20px] font-extrabold tracking-[-0.015em] text-[#0E1B2C] uppercase leading-tight"
            >
              CLINICAL HEALTH SUMMARY &amp; VITALS RECORD
            </h1>
            <p className="text-[11px] text-[#475569] mt-1">
              Physician Consultation Report • Patient Self-Tracking Data • pehleCURE Family Health Vault
            </p>
          </div>
        </div>

        {/* SECTION 1: PATIENT INFORMATION */}
        <section data-pdf-block="true" className="mt-4">
          <h2
            style={{ fontFamily: HEADING_FONT }}
            className="text-[11.5px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase mb-2"
          >
            PATIENT INFORMATION
          </h2>

          <div className="rounded-[10px] bg-[#F8FAFC] border border-[#CBD5E1] px-4 py-3 flex items-center gap-4">
            <div className="shrink-0">
              <MemberAvatar
                member={member}
                size="lg"
                animated={false}
                className="!bg-[#E6F7F5] !ring-2 !ring-[#14B8A6] !ring-offset-0"
              />
            </div>

            <div className="flex-1 min-w-0 text-[11px] leading-[1.65] text-[#1E293B] space-y-0.5">
              <div>
                <span className="font-bold text-[#0E1B2C]">Patient:</span>{' '}
                <span className="font-bold text-[#0E1B2C]">{member.name}</span>
                <span className="mx-1.5 text-[#94A3B8]">|</span>
                <span className="font-bold text-[#0E1B2C]">Relation:</span>{' '}
                <span>{member.relation || 'Family Member'}</span>
                <span className="mx-1.5 text-[#94A3B8]">|</span>
                <span className="font-bold text-[#0E1B2C]">Age:</span>{' '}
                <span>{ageYears !== null ? `${ageYears} yrs` : 'N/A'}</span>
                <span className="mx-1.5 text-[#94A3B8]">•</span>
                <span>{genderLabel}</span>
                <span className="mx-1.5 text-[#94A3B8]">•</span>
                <span className="font-bold text-[#0E1B2C]">DOB:</span>{' '}
                <span>{formattedDob}</span>
              </div>

              <div>
                <span className="font-bold text-[#0E1B2C]">Vital Stats:</span>{' '}
                <span>
                  Height: {member.heightCm ? `${member.heightCm} cm` : 'Not recorded'}
                </span>
                <span className="mx-1.5 text-[#94A3B8]">•</span>
                <span>
                  Weight: {latestWeightOverall ? `${latestWeightOverall} kg` : 'Not recorded'}
                </span>
                <span className="mx-1.5 text-[#94A3B8]">•</span>
                <span>
                  Asian BMI:{' '}
                  {patientHeaderBmi.bmi !== null
                    ? `${patientHeaderBmi.bmi.toFixed(1)} kg/m² (${patientHeaderBmi.status.label})`
                    : 'N/A'}
                </span>
              </div>

              <div>
                <span className="font-bold text-[#0E1B2C]">Conditions:</span>{' '}
                <span>
                  {member.conditions && member.conditions.length > 0
                    ? member.conditions.join(', ')
                    : 'Routine Preventive Monitoring (None recorded)'}
                </span>
              </div>

              <div>
                <span className="font-bold text-[#0E1B2C]">Care &amp; Vault:</span>{' '}
                <span>{family?.name ? `${family.name} Vault` : 'pehleCURE Family Health Vault'}</span>
                {emergencyLabel && (
                  <>
                    <span className="mx-1.5 text-[#94A3B8]">•</span>
                    <span className="font-bold text-[#0E1B2C]">Emergency:</span>{' '}
                    <span>{emergencyLabel}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: VITALS ANALYTICS & AVERAGES (Colored status text ONLY — ZERO boxes) */}
        <section data-pdf-block="true" className="mt-4">
          <h2
            style={{ fontFamily: HEADING_FONT }}
            className="text-[11.5px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase mb-2"
          >
            {windowMeta.shortPrefix} VITALS ANALYTICS &amp; AVERAGES
          </h2>

          <div className="grid grid-cols-5 gap-2.5">
            {/* BP Avg */}
            <div className="rounded-[9px] bg-white border border-[#CBD5E1] px-2.5 py-2.5 flex flex-col justify-between">
              <div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9px] font-bold tracking-[0.03em] text-[#475569] uppercase"
                >
                  BP AVERAGE
                </p>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[15px] font-extrabold text-[#0E1B2C] leading-tight mt-1"
                >
                  {avgSys && avgDia ? `${avgSys} / ${avgDia}` : '—'}
                  {avgSys && avgDia && (
                    <span className="text-[9.5px] font-semibold text-[#475569] ml-0.5">mmHg</span>
                  )}
                </p>
                <p className="text-[8.5px] text-[#64748B] mt-0.5">
                  From {bpReadings.length} logs • Target: &lt; 120/80
                </p>
                <p
                  style={{ color: bpAvgStatus.color }}
                  className="text-[9.5px] font-semibold leading-snug mt-1.5"
                >
                  {bpAvgStatus.label}
                </p>
              </div>
              <div className="mt-2">
                <MetricSparklineSvg
                  values={bpChronological.map((r) => r.systolic || 0)}
                  secondaryValues={bpChronological.map((r) => r.diastolic || 0)}
                  color="#FF6B2B"
                  secondaryColor="#14B8A6"
                />
              </div>
            </div>

            {/* Fasting Sugar Avg */}
            <div className="rounded-[9px] bg-white border border-[#CBD5E1] px-2.5 py-2.5 flex flex-col justify-between">
              <div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9px] font-bold tracking-[0.03em] text-[#475569] uppercase"
                >
                  FASTING SUGAR AVG
                </p>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[15px] font-extrabold text-[#0E1B2C] leading-tight mt-1"
                >
                  {avgFasting !== null ? avgFasting : '—'}
                  {avgFasting !== null && (
                    <span className="text-[9.5px] font-semibold text-[#475569] ml-0.5">mg/dL</span>
                  )}
                </p>
                <p className="text-[8.5px] text-[#64748B] mt-0.5">
                  From {fastingSugars.length} logs • Target: &lt; 100
                </p>
                <p
                  style={{ color: fastingAvgStatus.color }}
                  className="text-[9.5px] font-semibold leading-snug mt-1.5"
                >
                  {fastingAvgStatus.label}
                </p>
              </div>
              <div className="mt-2">
                <MetricSparklineSvg
                  values={[...fastingSugars].reverse().map((r) => r.sugar || 0)}
                  color="#14B8A6"
                />
              </div>
            </div>

            {/* Post-Meal Sugar Avg */}
            <div className="rounded-[9px] bg-white border border-[#CBD5E1] px-2.5 py-2.5 flex flex-col justify-between">
              <div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9px] font-bold tracking-[0.03em] text-[#475569] uppercase"
                >
                  POST-MEAL SUGAR AVG
                </p>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[15px] font-extrabold text-[#0E1B2C] leading-tight mt-1"
                >
                  {avgPostMeal !== null ? avgPostMeal : '—'}
                  {avgPostMeal !== null && (
                    <span className="text-[9.5px] font-semibold text-[#475569] ml-0.5">mg/dL</span>
                  )}
                </p>
                <p className="text-[8.5px] text-[#64748B] mt-0.5">
                  From {postMealSugars.length} logs • Target: &lt; 140
                </p>
                <p
                  style={{ color: postMealAvgStatus.color }}
                  className="text-[9.5px] font-semibold leading-snug mt-1.5"
                >
                  {postMealAvgStatus.label}
                </p>
              </div>
              <div className="mt-2">
                <MetricSparklineSvg
                  values={[...postMealSugars].reverse().map((r) => r.sugar || 0)}
                  color="#059669"
                />
              </div>
            </div>

            {/* Random Sugar Avg */}
            <div className="rounded-[9px] bg-white border border-[#CBD5E1] px-2.5 py-2.5 flex flex-col justify-between">
              <div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9px] font-bold tracking-[0.03em] text-[#475569] uppercase"
                >
                  RANDOM SUGAR AVG
                </p>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[15px] font-extrabold text-[#0E1B2C] leading-tight mt-1"
                >
                  {avgRandom !== null ? avgRandom : '—'}
                  {avgRandom !== null && (
                    <span className="text-[9.5px] font-semibold text-[#475569] ml-0.5">mg/dL</span>
                  )}
                </p>
                <p className="text-[8.5px] text-[#64748B] mt-0.5">
                  From {randomSugars.length} logs • Target: &lt; 140
                </p>
                <p
                  style={{ color: randomAvgStatus.color }}
                  className="text-[9.5px] font-semibold leading-snug mt-1.5"
                >
                  {randomAvgStatus.label}
                </p>
              </div>
              <div className="mt-2">
                <MetricSparklineSvg
                  values={[...randomSugars].reverse().map((r) => r.sugar || 0)}
                  color="#D97706"
                />
              </div>
            </div>

            {/* Weight & Asian BMI */}
            <div className="rounded-[9px] bg-white border border-[#CBD5E1] px-2.5 py-2.5 flex flex-col justify-between">
              <div>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[9px] font-bold tracking-[0.03em] text-[#475569] uppercase"
                >
                  WEIGHT &amp; ASIAN BMI
                </p>
                <p
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[14.5px] font-extrabold text-[#0E1B2C] leading-tight mt-1"
                >
                  {latestWeight !== null ? (
                    <>
                      {latestWeight}
                      <span className="text-[9.5px] font-semibold text-[#475569] ml-0.5">kg</span>
                      {weightBmiCard.bmi !== null && (
                        <span className="text-[11px] font-bold text-[#334155] ml-1">
                          / {weightBmiCard.bmi.toFixed(1)}
                        </span>
                      )}
                    </>
                  ) : (
                    '—'
                  )}
                </p>
                <p className="text-[8.5px] text-[#64748B] mt-0.5">
                  From {weightReadings.length} logs • Target: 18.5–22.9
                </p>
                <p
                  style={{ color: weightBmiCard.status.color }}
                  className="text-[9.5px] font-semibold leading-snug mt-1.5"
                >
                  {weightBmiCard.status.label}
                </p>
              </div>
              <div className="mt-2">
                <MetricSparklineSvg
                  values={[...weightReadings].reverse().map((r) => r.weightKg || 0)}
                  color="#059669"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: MINI TREND VISUALIZATION */}
        <section data-pdf-block="true" className="mt-4">
          <h2
            style={{ fontFamily: HEADING_FONT }}
            className="text-[11.5px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase mb-2"
          >
            MINI TREND VISUALIZATION
          </h2>

          <div className="rounded-[10px] bg-white border border-[#CBD5E1] px-4 py-3 grid grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[10.5px] font-bold text-[#0E1B2C]"
                >
                  {windowMeta.chartPrefix} Blood Pressure Trend
                </h3>
                <div className="flex items-center gap-2.5 text-[9px] text-[#475569] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{ backgroundColor: '#FF6B2B' }}
                    />
                    Systolic
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{ backgroundColor: '#14B8A6' }}
                    />
                    Diastolic
                  </span>
                </div>
              </div>
              <BpTrendChartSvg readings={bpReadings} />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[10.5px] font-bold text-[#0E1B2C]"
                >
                  {windowMeta.chartPrefix} Glucose Trend
                </h3>
                <div className="flex items-center gap-2.5 text-[9px] text-[#475569] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{ backgroundColor: '#475569' }}
                    />
                    Fasting
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{ backgroundColor: '#10B981' }}
                    />
                    Post-Meal / Random
                  </span>
                </div>
              </div>
              <GlucoseTrendChartSvg readings={sugarReadings} />
            </div>
          </div>
        </section>

        {/* SECTION 4: ACTIVE MEDICATIONS & PRESCRIPTIONS */}
        <section className="mt-4">
          <div className="rounded-[10px] border border-[#CBD5E1] overflow-hidden">
            <div
              data-pdf-block="true"
              className="bg-[#F1F5F9] px-3.5 py-2 border-b border-[#CBD5E1] flex items-center justify-between"
            >
              <h2
                style={{ fontFamily: HEADING_FONT }}
                className="text-[11px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                ACTIVE MEDICATIONS &amp; PRESCRIPTIONS
              </h2>
              <span className="text-[9.5px] font-semibold text-[#64748B]">
                {medicines.length} {medicines.length === 1 ? 'prescription' : 'prescriptions'} listed
              </span>
            </div>

            <table className="w-full border-collapse text-[10.5px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                  <th
                    style={{ fontFamily: HEADING_FONT }}
                    className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3.5 py-2 w-[25%]"
                  >
                    Medication &amp; Dosage
                  </th>
                  <th
                    style={{ fontFamily: HEADING_FONT }}
                    className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[29%]"
                  >
                    Composition / Salts
                  </th>
                  <th
                    style={{ fontFamily: HEADING_FONT }}
                    className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[24%]"
                  >
                    Timing &amp; Frequency
                  </th>
                  <th
                    style={{ fontFamily: HEADING_FONT }}
                    className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[22%]"
                  >
                    Purpose / Notes
                  </th>
                </tr>
              </thead>
              <tbody>
                {medicines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3.5 py-3 text-center text-[#64748B] italic text-[10.5px]"
                    >
                      No active medications documented for this profile.
                    </td>
                  </tr>
                ) : (
                  medicines.map((med, idx) => (
                    <tr
                      key={med.id}
                      style={{ backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}
                      className="border-t border-[#E2E8F0] align-top"
                    >
                      <td className="px-3.5 py-2 font-bold text-[#0E1B2C]">
                        {med.name}
                        {med.dose ? (
                          <span className="font-normal text-[#475569]"> ({med.dose})</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-[#334155]">
                        {formatMedicineComposition(med)}
                      </td>
                      <td className="px-3 py-2 text-[#1E293B]">
                        {formatMedicineTiming(med)}
                      </td>
                      <td className="px-3 py-2 text-[#475569]">
                        {med.instructions || med.condition || med.use || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 5: VITALS LOGS (Colored status text ONLY — ZERO boxes) */}
        <section className="mt-4">
          <h2
            style={{ fontFamily: HEADING_FONT }}
            className="text-[11.5px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase mb-2"
          >
            {windowMeta.shortPrefix} VITALS LOGS
          </h2>

          {/* 5A. BP & Pulse Log */}
          <div className="mb-3.5">
            <div data-pdf-block="true" className="flex items-baseline justify-between mb-1.5">
              <h3
                style={{ fontFamily: HEADING_FONT }}
                className="text-[10px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                BLOOD PRESSURE &amp; HEART RATE (PULSE) LOG
              </h3>
              <span className="text-[9.5px] text-[#64748B]">
                {bpReadings.length} {bpReadings.length === 1 ? 'record' : 'records'} total
              </span>
            </div>

            <div className="rounded-[9px] border border-[#CBD5E1] overflow-hidden">
              <table className="w-full border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155]">
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[20%]"
                    >
                      Date &amp; Time
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[18%]"
                    >
                      Blood Pressure
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[12%]"
                    >
                      Pulse
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[25%]"
                    >
                      Clinical Status
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[25%]"
                    >
                      Notes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bpReadings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-3 text-center text-[#64748B] italic text-[10.5px]"
                      >
                        No blood pressure readings recorded in this reporting window.
                      </td>
                    </tr>
                  ) : (
                    bpReadings.map((r, idx) => {
                      const bpStatus = getBpClinicalStatus(r.systolic, r.diastolic);
                      return (
                        <tr
                          key={r.id}
                          style={{ backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}
                          className="border-t border-[#E2E8F0]"
                        >
                          <td className="px-3 py-1.5 text-[#1E293B] whitespace-nowrap">
                            {formatLogTimestamp(r.takenAt)}
                          </td>
                          <td className="px-3 py-1.5 font-bold text-[#0E1B2C] whitespace-nowrap">
                            {r.systolic ?? '—'} / {r.diastolic ?? '—'}{' '}
                            <span className="font-normal text-[#64748B] text-[9.5px]">mmHg</span>
                          </td>
                          <td className="px-3 py-1.5 text-[#1E293B] whitespace-nowrap">
                            {r.pulse ? `${r.pulse} bpm` : '—'}
                          </td>
                          <td
                            style={{ color: bpStatus.color }}
                            className="px-3 py-1.5 font-semibold whitespace-nowrap"
                          >
                            {bpStatus.label}
                          </td>
                          <td className="px-3 py-1.5 text-[#475569]">{r.note?.trim() || '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5B. Blood Sugar Log */}
          <div className={weightReadings.length > 0 ? 'mb-3.5' : ''}>
            <div data-pdf-block="true" className="flex items-baseline justify-between mb-1.5">
              <h3
                style={{ fontFamily: HEADING_FONT }}
                className="text-[10px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase"
              >
                BLOOD SUGAR (DIABETES) MONITORING LOG
              </h3>
              <span className="text-[9.5px] text-[#64748B]">
                {sugarReadings.length} {sugarReadings.length === 1 ? 'record' : 'records'} total
              </span>
            </div>

            <div className="rounded-[9px] border border-[#CBD5E1] overflow-hidden">
              <table className="w-full border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155]">
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[20%]"
                    >
                      Date &amp; Time
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[16%]"
                    >
                      Blood Sugar
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[15%]"
                    >
                      Timing Context
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[24%]"
                    >
                      Status
                    </th>
                    <th
                      style={{ fontFamily: HEADING_FONT }}
                      className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[25%]"
                    >
                      Notes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sugarReadings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-3 text-center text-[#64748B] italic text-[10.5px]"
                      >
                        No blood sugar readings recorded in this reporting window.
                      </td>
                    </tr>
                  ) : (
                    sugarReadings.map((r, idx) => {
                      const sugarStatus = getSugarClinicalStatus(r.sugar, r.sugarContext);
                      return (
                        <tr
                          key={r.id}
                          style={{ backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}
                          className="border-t border-[#E2E8F0]"
                        >
                          <td className="px-3 py-1.5 text-[#1E293B] whitespace-nowrap">
                            {formatLogTimestamp(r.takenAt)}
                          </td>
                          <td className="px-3 py-1.5 font-bold text-[#0E1B2C] whitespace-nowrap">
                            {r.sugar ?? '—'}{' '}
                            <span className="font-normal text-[#64748B] text-[9.5px]">mg/dL</span>
                          </td>
                          <td className="px-3 py-1.5 text-[#1E293B] whitespace-nowrap">
                            {formatSugarContextLabel(r.sugarContext)}
                          </td>
                          <td
                            style={{ color: sugarStatus.color }}
                            className="px-3 py-1.5 font-semibold whitespace-nowrap"
                          >
                            {sugarStatus.label}
                          </td>
                          <td className="px-3 py-1.5 text-[#475569]">{r.note?.trim() || '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5C. Weight Log (Rendered only if weight logs exist in selected window) */}
          {weightReadings.length > 0 && (
            <div>
              <div data-pdf-block="true" className="flex items-baseline justify-between mb-1.5">
                <h3
                  style={{ fontFamily: HEADING_FONT }}
                  className="text-[10px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase"
                >
                  BODY WEIGHT &amp; ASIAN BMI LOG
                </h3>
                <span className="text-[9.5px] text-[#64748B]">
                  {weightReadings.length} {weightReadings.length === 1 ? 'record' : 'records'} total
                </span>
              </div>

              <div className="rounded-[9px] border border-[#CBD5E1] overflow-hidden">
                <table className="w-full border-collapse text-[10.5px]">
                  <thead>
                    <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155]">
                      <th
                        style={{ fontFamily: HEADING_FONT }}
                        className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[20%]"
                      >
                        Date &amp; Time
                      </th>
                      <th
                        style={{ fontFamily: HEADING_FONT }}
                        className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[16%]"
                      >
                        Weight
                      </th>
                      <th
                        style={{ fontFamily: HEADING_FONT }}
                        className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[16%]"
                      >
                        Asian BMI
                      </th>
                      <th
                        style={{ fontFamily: HEADING_FONT }}
                        className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[23%]"
                      >
                        Status
                      </th>
                      <th
                        style={{ fontFamily: HEADING_FONT }}
                        className="text-left font-bold text-[9px] uppercase tracking-[0.04em] px-3 py-2 w-[25%]"
                      >
                        Notes
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {weightReadings.map((r, idx) => {
                      const rowBmi = computeAsianBmi(r.weightKg, member.heightCm);
                      return (
                        <tr
                          key={r.id}
                          style={{ backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}
                          className="border-t border-[#E2E8F0]"
                        >
                          <td className="px-3 py-1.5 text-[#1E293B] whitespace-nowrap">
                            {formatLogTimestamp(r.takenAt)}
                          </td>
                          <td className="px-3 py-1.5 font-bold text-[#0E1B2C] whitespace-nowrap">
                            {r.weightKg ?? '—'}{' '}
                            <span className="font-normal text-[#64748B] text-[9.5px]">kg</span>
                          </td>
                          <td className="px-3 py-1.5 text-[#1E293B] whitespace-nowrap">
                            {rowBmi.bmi !== null ? `${rowBmi.bmi.toFixed(1)} kg/m²` : '—'}
                          </td>
                          <td
                            style={{ color: rowBmi.status.color }}
                            className="px-3 py-1.5 font-semibold whitespace-nowrap"
                          >
                            {rowBmi.status.label}
                          </td>
                          <td className="px-3 py-1.5 text-[#475569]">{r.note?.trim() || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 6: ATTENDING PHYSICIAN REVIEW & SIGN-OFF + FOOTER */}
        <footer data-pdf-block="true" className="mt-5 pt-3 border-t border-[#E2E8F0]">
          <h2
            style={{ fontFamily: HEADING_FONT }}
            className="text-[11px] font-extrabold tracking-[0.04em] text-[#0E1B2C] uppercase mb-2.5"
          >
            ATTENDING PHYSICIAN REVIEW &amp; SIGN-OFF
          </h2>

          <div className="space-y-3.5 text-[10.5px] text-[#334155]">
            <div className="flex items-end gap-2">
              <span className="font-semibold text-[#0E1B2C] shrink-0">
                Notes / Recommendations:
              </span>
              <div className="flex-1 border-b border-[#94A3B8]" />
            </div>

            <div className="flex items-end gap-6 pt-1">
              <div className="flex items-end gap-2 flex-1">
                <span className="font-semibold text-[#0E1B2C] shrink-0">Physician Signature:</span>
                <div className="flex-1 border-b border-[#94A3B8]" />
              </div>
              <div className="flex items-end gap-2 w-[210px]">
                <span className="font-semibold text-[#0E1B2C] shrink-0">Date:</span>
                <div className="flex-1 border-b border-[#94A3B8]" />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[#E2E8F0] text-center text-[9.5px] leading-[1.5] text-[#64748B]">
            <p>
              Patient self-tracking record generated via pehleCURE Family Health Vault for physician
              review. Please confirm diagnostic targets with consulting doctor.
            </p>
            <p className="mt-0.5 text-[#475569] font-medium">
              Document ID: {docId} • Generated {formattedDate} • pehlecure.com
            </p>
          </div>
        </footer>
      </div>

      {/* =================================================================
          DEDICATED OFF-SCREEN 4:5 SHAREABLE REPORT CARD (1080x1350px PNG)
         ================================================================= */}
      <ShareableReportCard
        ref={shareCardRef}
        member={member}
        allReadings={readings}
        windowReadings={filteredReadings}
        medicines={medicines}
        daysRange={daysRange}
        generatedAt={generatedAt}
      />
    </div>
  );
};
