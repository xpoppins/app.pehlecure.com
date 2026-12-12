import { ArrowRight, Droplet, Heart, Plus, Scale } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePreferences } from '../context/PreferencesContext';
import { Reading } from '../types';

interface HomeVitalsGraphProps {
  readings: Reading[];
  memberName?: string;
  onLogClick?: () => void;
}

export const HomeVitalsGraph: React.FC<HomeVitalsGraphProps> = ({
  readings,
  memberName = 'Member',
  onLogClick,
}) => {
  const navigate = useNavigate();
  const { language, isDarkMode } = usePreferences();
  const [activeTab, setActiveTab] = useState<'bp' | 'sugar' | 'weight'>('bp');

  const chartData = useMemo(() => {
    return readings
      .filter((r) => r.type === activeTab)
      .slice(0, 10)
      .reverse()
      .map((r) => {
        const d = new Date(r.takenAt);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return {
          label,
          fullDate: `${label}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          v1:
            activeTab === 'bp'
              ? r.systolic || 120
              : activeTab === 'sugar'
              ? r.sugar || 100
              : r.weightKg || 70,
          v2: activeTab === 'bp' ? r.diastolic || 80 : undefined,
          statusText: r.statusText || 'Optimal',
        };
      });
  }, [readings, activeTab]);

  const hasData = chartData.length > 0;

  const yDomain = useMemo<[number, number]>(() => {
    if (!hasData) {
      if (activeTab === 'bp') return [50, 150];
      if (activeTab === 'sugar') return [60, 180];
      return [50, 90];
    }
    const vals = chartData.flatMap((d) => (d.v2 !== undefined ? [d.v1, d.v2] : [d.v1]));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    if (activeTab === 'bp') return [Math.min(50, Math.floor((min - 10) / 10) * 10), Math.max(150, Math.ceil((max + 10) / 10) * 10)];
    if (activeTab === 'sugar') return [Math.min(60, Math.floor((min - 10) / 10) * 10), Math.max(160, Math.ceil((max + 15) / 10) * 10)];
    return [Math.max(20, Math.floor(min - 3)), Math.ceil(max + 3)];
  }, [chartData, activeTab, hasData]);

  const safeRange = useMemo<[number, number]>(() => {
    if (activeTab === 'bp') return [65, 120];
    if (activeTab === 'sugar') return [70, 140];
    return [yDomain[0] + 1, yDomain[1] - 1];
  }, [activeTab, yDomain]);

  const primaryStroke = activeTab === 'bp' ? '#FF6B2B' : activeTab === 'sugar' ? '#0D9488' : '#0D9488';
  const unitLabel = activeTab === 'bp' ? 'mmHg' : activeTab === 'sugar' ? 'mg/dL' : 'kg';

  return (
    <div className="rounded-[20px] bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#1F1F1F] shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-3 h-full transition-colors">
      {/* Header Row: Title + Segmented Pill Toggle + Full History Link */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h3 className="text-[15px] sm:text-base font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
          {language === 'hi' ? 'हाल के वाइटल्स रुझान' : 'Recent Vitals Trend'}
        </h3>

        <div className="flex items-center gap-3 flex-wrap">
          <div
            role="tablist"
            aria-label="Vital trend type"
            className="inline-flex items-center p-0.5 rounded-xl bg-[#F2F2F7] dark:bg-[#161618] border border-slate-900/[0.05] dark:border-[#242428]"
          >
            {(
              [
                { id: 'bp', label: 'BP' },
                { id: 'sugar', label: 'Sugar' },
                { id: 'weight', label: 'Weight' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#0A0A0A] text-[#0E1B2C] dark:text-[#F8FAFC] shadow-2xs'
                    : 'text-[#64748B] dark:text-[#A1A1AA] hover:text-[#0E1B2C] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => navigate(`/track?tab=${activeTab}`)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6] hover:text-[#0F766E] dark:hover:text-teal-300 cursor-pointer whitespace-nowrap"
          >
            <span>{language === 'hi' ? 'पूर्ण इतिहास' : 'Full History'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Chart Body */}
      <div className="relative w-full h-[196px]">
        {!hasData ? (
          <div className="w-full h-full rounded-2xl bg-[#F8FAFC] dark:bg-[#111113] border border-dashed border-slate-200 dark:border-[#242428] flex flex-col items-center justify-center text-center px-4">
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#0A0A0A] border border-slate-900/[0.07] dark:border-[#222224] flex items-center justify-center mb-2">
              {activeTab === 'bp' ? (
                <Heart className="w-4.5 h-4.5 text-[#EF4444]" />
              ) : activeTab === 'sugar' ? (
                <Droplet className="w-4.5 h-4.5 text-[#0D9488]" />
              ) : (
                <Scale className="w-4.5 h-4.5 text-[#64748B]" />
              )}
            </div>
            <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC]">
              {language === 'hi'
                ? `${memberName} के लिए अभी कोई रीडिंग नहीं`
                : `No ${activeTab === 'bp' ? 'Blood Pressure' : activeTab === 'sugar' ? 'Blood Sugar' : 'Weight'} readings yet`}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5 max-w-xs">
              {language === 'hi'
                ? 'पहली रीडिंग दर्ज करें और रुझान चार्ट देखें।'
                : 'Log a measurement to visualize trends against the healthy zone.'}
            </p>
            <button
              type="button"
              onClick={() => (onLogClick ? onLogClick() : navigate(`/track?tab=${activeTab}`))}
              className="mt-3 px-3.5 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>{language === 'hi' ? 'रीडिंग दर्ज करें' : `Record ${activeTab === 'bp' ? 'BP' : activeTab === 'sugar' ? 'Sugar' : 'Weight'}`}</span>
            </button>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={isDarkMode ? '#1F1F23' : '#E2E8F0'}
              />
              {activeTab !== 'weight' && (
                <ReferenceArea
                  y1={safeRange[0]}
                  y2={safeRange[1]}
                  fill="#10B981"
                  fillOpacity={isDarkMode ? 0.1 : 0.08}
                  ifOverflow="extendDomain"
                />
              )}
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: isDarkMode ? '#A1A1AA' : '#64748B', fontSize: 11, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                domain={yDomain}
                axisLine={false}
                tickLine={false}
                tick={{ fill: isDarkMode ? '#A1A1AA' : '#64748B', fontSize: 11, fontWeight: 500 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDarkMode ? '#0D0D0D' : '#FFFFFF',
                  borderColor: isDarkMode ? '#262628' : '#E2E8F0',
                  borderRadius: '12px',
                  fontSize: '12px',
                  boxShadow: '0 6px 20px rgba(15,23,42,0.12)',
                }}
                labelStyle={{ fontWeight: 700, color: isDarkMode ? '#F8FAFC' : '#0E1B2C', marginBottom: 4 }}
                formatter={(val: any, name: any) => [
                  `${val} ${unitLabel}`,
                  name === 'v1'
                    ? activeTab === 'bp'
                      ? 'Systolic'
                      : activeTab === 'sugar'
                      ? 'Blood Sugar'
                      : 'Weight'
                    : 'Diastolic',
                ]}
              />
              <Line
                type="monotone"
                dataKey="v1"
                stroke={primaryStroke}
                strokeWidth={2.5}
                dot={{ r: 4, fill: primaryStroke, stroke: isDarkMode ? '#0A0A0A' : '#FFFFFF', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: primaryStroke, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              {activeTab === 'bp' && (
                <Line
                  type="monotone"
                  dataKey="v2"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0D9488', stroke: isDarkMode ? '#0A0A0A' : '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#0D9488', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
