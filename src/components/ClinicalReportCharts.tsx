import React from 'react';
import { Reading } from '../types';

interface SparklineProps {
  values: number[];
  secondaryValues?: number[];
  color: string;
  secondaryColor?: string;
  fillColor?: string;
}

/**
 * Pure inline SVG micro-sparkline for the 5-card Vitals Analytics & Averages strip.
 * Renders a subtle dotted baseline when fewer than 2 readings exist so card heights stay aligned.
 */
export const MetricSparklineSvg: React.FC<SparklineProps> = ({
  values,
  secondaryValues,
  color,
  secondaryColor = '#14B8A6',
  fillColor,
}) => {
  const width = 128;
  const height = 28;
  const padX = 5;
  const padY = 5;

  const validPrimary = values.filter((v) => Number.isFinite(v));
  const validSecondary = (secondaryValues || []).filter((v) => Number.isFinite(v));

  if (validPrimary.length < 2) {
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[26px] block overflow-visible"
        aria-hidden="true"
      >
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="#CBD5E1"
          strokeWidth="1.25"
          strokeDasharray="2.5 3"
        />
        {validPrimary.length === 1 && (
          <circle cx={width / 2} cy={height / 2} r="2.8" fill={color} stroke="#FFFFFF" strokeWidth="1" />
        )}
      </svg>
    );
  }

  // Use last 12 chronological readings for clean sparkline rhythm
  const primarySlice = validPrimary.slice(-12);
  const secondarySlice = validSecondary.length >= 2 ? validSecondary.slice(-12) : [];

  const allVals = [...primarySlice, ...secondarySlice];
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const spread = Math.max(8, rawMax - rawMin);
  const minVal = rawMin - spread * 0.12;
  const maxVal = rawMax + spread * 0.12;
  const range = Math.max(1, maxVal - minVal);

  const toPoints = (arr: number[]) =>
    arr.map((val, idx) => {
      const x = padX + (idx / Math.max(1, arr.length - 1)) * (width - padX * 2);
      const y = height - padY - ((val - minVal) / range) * (height - padY * 2);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

  const pPts = toPoints(primarySlice);
  const sPts = secondarySlice.length >= 2 ? toPoints(secondarySlice) : [];

  const pLine = pPts.map((p) => `${p.x},${p.y}`).join(' ');
  const sLine = sPts.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath = `M ${pPts[0].x},${height - 2} L ${pPts
    .map((p) => `${p.x},${p.y}`)
    .join(' L ')} L ${pPts[pPts.length - 1].x},${height - 2} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-[26px] block overflow-visible"
      aria-hidden="true"
    >
      <path d={areaPath} fill={fillColor || color} fillOpacity="0.1" />
      {sPts.length >= 2 && (
        <>
          <polyline
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={sLine}
          />
          {sPts.map((pt, i) => (
            <circle
              key={`s-${i}`}
              cx={pt.x}
              cy={pt.y}
              r="1.9"
              fill={secondaryColor}
              stroke="#FFFFFF"
              strokeWidth="0.7"
            />
          ))}
        </>
      )}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pLine}
      />
      {pPts.map((pt, i) => (
        <circle
          key={`p-${i}`}
          cx={pt.x}
          cy={pt.y}
          r="2.1"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="0.75"
        />
      ))}
    </svg>
  );
};

function formatAxisShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

/**
 * Side-by-side Blood Pressure Trend pure inline SVG chart for Section 3.
 */
export const BpTrendChartSvg: React.FC<{ readings: Reading[] }> = ({ readings }) => {
  // Chronological oldest -> newest, capped to most recent 14 points for clear print density
  const chronological = [...readings]
    .filter((r) => typeof r.systolic === 'number' && typeof r.diastolic === 'number')
    .sort((a, b) => new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime())
    .slice(-14);

  if (chronological.length === 0) {
    return (
      <div className="h-[110px] flex items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[11px] text-[#64748B]">
        No blood pressure readings recorded in this window.
      </div>
    );
  }

  const width = 356;
  const height = 112;
  const padL = 28;
  const padR = 10;
  const padT = 10;
  const padB = 20;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const sysVals = chronological.map((r) => r.systolic as number);
  const diaVals = chronological.map((r) => r.diastolic as number);

  const minY = Math.max(40, Math.floor((Math.min(...diaVals, 65) - 10) / 10) * 10);
  const maxY = Math.min(230, Math.ceil((Math.max(...sysVals, 135) + 10) / 10) * 10);
  const spanY = Math.max(30, maxY - minY);

  const getY = (val: number) =>
    Number((padT + plotH - ((val - minY) / spanY) * plotH).toFixed(1));
  const getX = (idx: number) =>
    chronological.length === 1
      ? Number((padL + plotW / 2).toFixed(1))
      : Number((padL + (idx / (chronological.length - 1)) * plotW).toFixed(1));

  // Soft target optimal zone (60–120 mmHg reference band)
  const targetTopY = getY(Math.min(maxY, 120));
  const targetBotY = getY(Math.max(minY, 80));
  const targetBandH = Math.max(0, targetBotY - targetTopY);

  const yTicks = [minY, Math.round((minY + maxY) / 2), maxY];

  const sysPoints = chronological.map((r, i) => ({
    x: getX(i),
    y: getY(r.systolic as number),
    val: r.systolic as number,
  }));
  const diaPoints = chronological.map((r, i) => ({
    x: getX(i),
    y: getY(r.diastolic as number),
    val: r.diastolic as number,
  }));

  const firstLabel = formatAxisShortDate(chronological[0].takenAt);
  const lastLabel =
    chronological.length > 1
      ? formatAxisShortDate(chronological[chronological.length - 1].takenAt)
      : '';

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-[112px] block overflow-visible"
      role="img"
      aria-label="Blood Pressure Trend Chart"
    >
      {/* Subtle target optimal band (80–120 mmHg) */}
      {targetBandH > 2 && (
        <rect
          x={padL}
          y={targetTopY}
          width={plotW}
          height={targetBandH}
          fill="#10B981"
          fillOpacity="0.11"
        />
      )}

      {/* Horizontal gridlines & Y ticks */}
      {yTicks.map((tick) => {
        const y = getY(tick);
        return (
          <g key={tick}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="#E2E8F0"
              strokeWidth="0.9"
            />
            <text
              x={padL - 5}
              y={y + 3}
              textAnchor="end"
              fill="#64748B"
              fontSize="8.5"
              fontFamily="Atkinson Hyperlegible, sans-serif"
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* 120 mmHg subtle dashed guide */}
      {120 > minY && 120 < maxY && (
        <line
          x1={padL}
          y1={getY(120)}
          x2={width - padR}
          y2={getY(120)}
          stroke="#10B981"
          strokeWidth="0.9"
          strokeDasharray="3 3"
          strokeOpacity="0.7"
        />
      )}

      {/* Systolic line & points */}
      {sysPoints.length > 1 && (
        <polyline
          fill="none"
          stroke="#FF6B2B"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={sysPoints.map((p) => `${p.x},${p.y}`).join(' ')}
        />
      )}
      {sysPoints.map((p, i) => (
        <circle
          key={`sys-${i}`}
          cx={p.x}
          cy={p.y}
          r="2.9"
          fill="#FF6B2B"
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      ))}

      {/* Diastolic line & points */}
      {diaPoints.length > 1 && (
        <polyline
          fill="none"
          stroke="#14B8A6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={diaPoints.map((p) => `${p.x},${p.y}`).join(' ')}
        />
      )}
      {diaPoints.map((p, i) => (
        <circle
          key={`dia-${i}`}
          cx={p.x}
          cy={p.y}
          r="2.9"
          fill="#14B8A6"
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      ))}

      {/* X-axis baseline & date range */}
      <line
        x1={padL}
        y1={height - padB}
        x2={width - padR}
        y2={height - padB}
        stroke="#CBD5E1"
        strokeWidth="1"
      />
      <text
        x={padL}
        y={height - 6}
        textAnchor="start"
        fill="#64748B"
        fontSize="8.5"
        fontFamily="Atkinson Hyperlegible, sans-serif"
      >
        {firstLabel}
      </text>
      {lastLabel && (
        <text
          x={width - padR}
          y={height - 6}
          textAnchor="end"
          fill="#64748B"
          fontSize="8.5"
          fontFamily="Atkinson Hyperlegible, sans-serif"
        >
          {lastLabel}
        </text>
      )}
    </svg>
  );
};

/**
 * Side-by-side Blood Glucose Trend pure inline SVG chart for Section 3.
 */
export const GlucoseTrendChartSvg: React.FC<{ readings: Reading[] }> = ({ readings }) => {
  const chronological = [...readings]
    .filter((r) => typeof r.sugar === 'number')
    .sort((a, b) => new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime())
    .slice(-16);

  if (chronological.length === 0) {
    return (
      <div className="h-[110px] flex items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[11px] text-[#64748B]">
        No blood glucose readings recorded in this window.
      </div>
    );
  }

  const width = 356;
  const height = 112;
  const padL = 28;
  const padR = 10;
  const padT = 10;
  const padB = 20;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const vals = chronological.map((r) => r.sugar as number);
  const minY = Math.max(50, Math.floor((Math.min(...vals, 80) - 10) / 10) * 10);
  const maxY = Math.min(400, Math.ceil((Math.max(...vals, 155) + 15) / 10) * 10);
  const spanY = Math.max(40, maxY - minY);

  const getY = (val: number) =>
    Number((padT + plotH - ((val - minY) / spanY) * plotH).toFixed(1));
  const getX = (idx: number) =>
    chronological.length === 1
      ? Number((padL + plotW / 2).toFixed(1))
      : Number((padL + (idx / (chronological.length - 1)) * plotW).toFixed(1));

  const fastingPoints: Array<{ x: number; y: number }> = [];
  const otherPoints: Array<{ x: number; y: number }> = [];

  chronological.forEach((r, idx) => {
    const pt = { x: getX(idx), y: getY(r.sugar as number) };
    if (r.sugarContext === 'fasting') {
      fastingPoints.push(pt);
    } else {
      otherPoints.push(pt);
    }
  });

  const yTicks = [minY, Math.round((minY + maxY) / 2), maxY];
  const ref140Y = getY(140);
  const firstLabel = formatAxisShortDate(chronological[0].takenAt);
  const lastLabel =
    chronological.length > 1
      ? formatAxisShortDate(chronological[chronological.length - 1].takenAt)
      : '';

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-[112px] block overflow-visible"
      role="img"
      aria-label="Blood Glucose Trend Chart"
    >
      {/* Subtle optimal glucose band (< 140 mg/dL) */}
      {140 > minY && (
        <rect
          x={padL}
          y={Math.max(padT, ref140Y)}
          width={plotW}
          height={Math.max(0, height - padB - Math.max(padT, ref140Y))}
          fill="#14B8A6"
          fillOpacity="0.07"
        />
      )}

      {/* Horizontal gridlines & Y ticks */}
      {yTicks.map((tick) => {
        const y = getY(tick);
        return (
          <g key={tick}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="#E2E8F0"
              strokeWidth="0.9"
            />
            <text
              x={padL - 5}
              y={y + 3}
              textAnchor="end"
              fill="#64748B"
              fontSize="8.5"
              fontFamily="Atkinson Hyperlegible, sans-serif"
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* 140 mg/dL dotted clinical target reference line */}
      {140 > minY && 140 < maxY && (
        <g>
          <line
            x1={padL}
            y1={ref140Y}
            x2={width - padR}
            y2={ref140Y}
            stroke="#0D9488"
            strokeWidth="1"
            strokeDasharray="3 3"
            strokeOpacity="0.8"
          />
          <text
            x={width - padR - 2}
            y={ref140Y - 3}
            textAnchor="end"
            fill="#0D9488"
            fontSize="7.5"
            fontWeight="700"
            fontFamily="Atkinson Hyperlegible, sans-serif"
          >
            140 target
          </text>
        </g>
      )}

      {/* Fasting series (Slate Blue) */}
      {fastingPoints.length > 1 && (
        <polyline
          fill="none"
          stroke="#475569"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={fastingPoints.map((p) => `${p.x},${p.y}`).join(' ')}
        />
      )}
      {fastingPoints.map((p, i) => (
        <circle
          key={`fast-${i}`}
          cx={p.x}
          cy={p.y}
          r="2.9"
          fill="#475569"
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      ))}

      {/* Post-Meal / Random series (Emerald Teal) */}
      {otherPoints.length > 1 && (
        <polyline
          fill="none"
          stroke="#10B981"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={otherPoints.map((p) => `${p.x},${p.y}`).join(' ')}
        />
      )}
      {otherPoints.map((p, i) => (
        <circle
          key={`pp-${i}`}
          cx={p.x}
          cy={p.y}
          r="2.9"
          fill="#10B981"
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      ))}

      {/* X-axis baseline & date range */}
      <line
        x1={padL}
        y1={height - padB}
        x2={width - padR}
        y2={height - padB}
        stroke="#CBD5E1"
        strokeWidth="1"
      />
      <text
        x={padL}
        y={height - 6}
        textAnchor="start"
        fill="#64748B"
        fontSize="8.5"
        fontFamily="Atkinson Hyperlegible, sans-serif"
      >
        {firstLabel}
      </text>
      {lastLabel && (
        <text
          x={width - padR}
          y={height - 6}
          textAnchor="end"
          fill="#64748B"
          fontSize="8.5"
          fontFamily="Atkinson Hyperlegible, sans-serif"
        >
          {lastLabel}
        </text>
      )}
    </svg>
  );
};
