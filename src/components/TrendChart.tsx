import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePreferences } from '../context/PreferencesContext';
import { Reading, ReadingType } from '../types';

interface TrendChartProps {
  readings: Reading[];
  type: ReadingType;
  days: 7 | 30 | 90;
}

export const TrendChart: React.FC<TrendChartProps> = ({ readings, type, days }) => {
  const { language } = usePreferences();

  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const filtered = readings
    .filter((r) => r.type === type && new Date(r.takenAt).getTime() >= cutoff)
    .sort((a, b) => new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime());

  if (filtered.length === 0) {
    return (
      <div className="card-apple w-full h-56 flex flex-col items-center justify-center p-6 text-center">
        <p className="text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
          {language === 'hi'
            ? 'इस समयावधि में कोई डेटा उपलब्ध नहीं है'
            : 'No readings found for this time period'}
        </p>
        <p className="text-sm text-[#64748B] dark:text-[#A1A1AA] mt-1">
          {language === 'hi'
            ? 'नया माप दर्ज करने पर यहाँ सुंदर चार्ट दिखाई देगा'
            : 'Add readings to see your health trend chart here'}
        </p>
      </div>
    );
  }

  const data = filtered.map((r) => {
    const d = new Date(r.takenAt);
    const dateLabel = `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}`;
    return {
      date: dateLabel,
      fullDate: d.toLocaleString(),
      systolic: r.systolic,
      diastolic: r.diastolic,
      pulse: r.pulse,
      sugar: r.sugar,
      weight: r.weightKg,
      status: r.status,
      statusText: r.statusText,
    };
  });

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload;
      return (
        <div className="bg-white/95 dark:bg-[#0A0A0A]/95 backdrop-blur-md border border-slate-900/[0.1] dark:border-[#2C2C2E] p-3.5 rounded-2xl shadow-xl text-left">
          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] tabular-nums">
            {p.fullDate}
          </p>
          {type === 'bp' && (
            <div className="mt-1">
              <p className="text-lg font-extrabold text-[#FF6B2B] tabular-nums">
                {p.systolic} / {p.diastolic}{' '}
                <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">mmHg</span>
              </p>
              {p.pulse && (
                <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
                  Pulse: {p.pulse} bpm
                </p>
              )}
            </div>
          )}
          {type === 'sugar' && (
            <p className="text-xl font-extrabold text-[#0D9488] dark:text-[#2DD4BF] mt-1 tabular-nums">
              {p.sugar}{' '}
              <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">mg/dL</span>
            </p>
          )}
          {type === 'weight' && (
            <p className="text-xl font-extrabold text-[#0E1B2C] dark:text-[#F8FAFC] mt-1 tabular-nums">
              {p.weight}{' '}
              <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">kg</span>
            </p>
          )}
          <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] mt-1 max-w-[210px]">
            {p.statusText}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="card-apple w-full p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <h4 className="text-[17px] font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
          {type === 'bp'
            ? language === 'hi'
              ? 'रक्तचाप का रुझान (BP Trend)'
              : 'Blood Pressure Trend'
            : type === 'sugar'
            ? language === 'hi'
              ? 'शुगर का रुझान (Sugar Trend)'
              : 'Blood Sugar Trend'
            : language === 'hi'
            ? 'वज़न का रुझान (Weight Trend)'
            : 'Weight Trend'}
        </h4>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] bg-[#DCFCE7] dark:bg-[#10B981]/15 px-3 py-1 rounded-full self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" />
          <span>{language === 'hi' ? 'हरा क्षेत्र: सामान्य सीमा' : 'Normal Target Range'}</span>
        </div>
      </div>

      <div className="w-full h-64 md:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 5 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="currentColor"
              className="text-slate-900/[0.06] dark:text-slate-700/60"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              stroke="#64748B"
              tick={{ fontSize: 11, fontWeight: 600, fill: '#64748B' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#64748B"
              tick={{ fontSize: 11, fontWeight: 600, fill: '#64748B' }}
              domain={
                type === 'bp'
                  ? [50, 190]
                  : type === 'sugar'
                  ? [60, 240]
                  : ['auto', 'auto']
              }
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} />

            {type === 'bp' && (
              <>
                <ReferenceArea
                  y1={90}
                  y2={120}
                  fill="#10B981"
                  fillOpacity={0.11}
                  stroke="#10B981"
                  strokeDasharray="2 2"
                  strokeOpacity={0.35}
                />
                <ReferenceArea
                  y1={60}
                  y2={80}
                  fill="#10B981"
                  fillOpacity={0.07}
                  stroke="#10B981"
                  strokeDasharray="2 2"
                  strokeOpacity={0.25}
                />
                <Legend
                  verticalAlign="top"
                  height={34}
                  formatter={(val) => (
                    <span className="text-xs font-semibold text-[#0E1B2C] dark:text-[#F8FAFC] mx-1">
                      {val === 'systolic' ? 'Upper (Systolic)' : 'Lower (Diastolic)'}
                    </span>
                  )}
                />
                <Line
                  type="monotone"
                  dataKey="systolic"
                  name="systolic"
                  stroke="#FF6B2B"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#FF6B2B', strokeWidth: 0 }}
                  activeDot={{ r: 6.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="diastolic"
                  name="diastolic"
                  stroke="#14B8A6"
                  strokeWidth={2.75}
                  dot={{ r: 4, fill: '#14B8A6', strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                />
              </>
            )}

            {type === 'sugar' && (
              <>
                <ReferenceArea
                  y1={70}
                  y2={140}
                  fill="#10B981"
                  fillOpacity={0.12}
                  stroke="#10B981"
                  strokeDasharray="2 2"
                  strokeOpacity={0.35}
                />
                <Line
                  type="monotone"
                  dataKey="sugar"
                  name="sugar"
                  stroke="#14B8A6"
                  strokeWidth={3}
                  dot={{ r: 4.5, fill: '#14B8A6', strokeWidth: 0 }}
                  activeDot={{ r: 6.5 }}
                />
              </>
            )}

            {type === 'weight' && (
              <Line
                type="monotone"
                dataKey="weight"
                name="weight"
                stroke="#0D9488"
                strokeWidth={3}
                dot={{ r: 4.5, fill: '#0D9488', strokeWidth: 0 }}
                activeDot={{ r: 6.5 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
