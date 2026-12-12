import React from 'react';
import { FoodIconKey } from '../types';

interface FoodDishIllustrationProps {
  iconKey: FoodIconKey;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Clean, Apple Health-inspired flat botanical/culinary SVG dish illustrations
 * matching the reference aesthetic (soft tinted plates, bowls, cups — zero raw emojis).
 */
export const FoodDishIllustration: React.FC<FoodDishIllustrationProps> = ({
  iconKey,
  size = 'md',
  className = '',
}) => {
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-20 h-20';

  const renderArt = () => {
    switch (iconKey) {
      case 'karela':
        return (
          <g>
            <ellipse cx="48" cy="58" rx="34" ry="13" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="48" cy="56" rx="26" ry="8.5" fill="#F8FAFC" />
            <path
              d="M28 53C33 41 53 33 66 36C70 38 69 47 60 54C49 62 33 62 28 53Z"
              fill="#4ADE80"
              stroke="#166534"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M36 52C44 45 53 41 62 41" stroke="#166534" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" />
            <circle cx="58" cy="54" r="6.5" fill="#86EFAC" stroke="#166534" strokeWidth="1.8" />
            <circle cx="58" cy="54" r="2.5" fill="#DCFCE7" />
            <circle cx="46" cy="58" r="5.5" fill="#86EFAC" stroke="#166534" strokeWidth="1.8" />
            <circle cx="46" cy="58" r="2" fill="#DCFCE7" />
          </g>
        );

      case 'paratha':
        return (
          <g>
            <ellipse cx="48" cy="60" rx="35" ry="13" fill="#FDE68A" fillOpacity="0.45" stroke="#64748B" strokeWidth="2" />
            <ellipse cx="42" cy="55" rx="22" ry="12" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
            <ellipse cx="42" cy="52" rx="20" ry="10.5" fill="#FCD34D" stroke="#92400E" strokeWidth="1.8" />
            <path d="M31 50L44 47M36 56L52 52M42 44L49 48" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
            {/* Small curd katori */}
            <path d="M55 44H73L70 55C69 57 59 57 58 55L55 44Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.8" />
            <ellipse cx="64" cy="44" rx="9" ry="3.5" fill="#FFFFFF" stroke="#475569" strokeWidth="1.6" />
            <path d="M67 42L73 34" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'khichdi':
        return (
          <g>
            {/* Steam */}
            <path d="M39 24C37 28 41 30 39 34M48 21C46 25 50 28 48 32M57 24C55 28 59 30 57 34" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            {/* Bowl */}
            <path d="M22 47H74C73 63 62 71 48 71C34 71 23 63 22 47Z" fill="#CBD5E1" stroke="#475569" strokeWidth="2" />
            <ellipse cx="48" cy="47" rx="26" ry="9" fill="#FACC15" stroke="#854D0E" strokeWidth="1.8" />
            {/* Lentil & herb garnish */}
            <circle cx="40" cy="46" r="2.2" fill="#EA580C" />
            <circle cx="55" cy="48" r="2.2" fill="#EA580C" />
            <path d="M46 44C49 41 53 42 52 46C49 47 46 46 46 44Z" fill="#16A34A" />
            <path d="M43 49C45 47 48 48 47 50" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'makhana':
        return (
          <g>
            <path d="M24 50H72C70 65 61 72 48 72C35 72 26 65 24 50Z" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="48" cy="50" rx="24" ry="8" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.6" />
            {[
              [37, 45], [46, 42], [56, 44], [42, 50], [52, 50], [61, 49], [34, 50], [48, 47],
            ].map(([cx, cy], i) => (
              <g key={i}>
                <circle cx={cx} cy={cy} r="5.5" fill="#FEF9C3" stroke="#A16207" strokeWidth="1.5" />
                <circle cx={cx - 1.5} cy={cy - 1} r="1.2" fill="#CA8A04" />
              </g>
            ))}
          </g>
        );

      case 'chai':
      case 'tea_cup':
        return (
          <g>
            <path d="M41 22C39 26 43 29 41 33M51 20C49 24 53 27 51 31" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <ellipse cx="48" cy="68" rx="26" ry="7" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <path d="M31 41H63L59 64C58 67 36 67 35 64L31 41Z" fill={iconKey === 'tea_cup' ? '#ECFDF5' : '#FEF3C7'} stroke="#475569" strokeWidth="2" />
            <path d="M62 46C69 46 69 57 60 58" fill="none" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="47" cy="41" rx="16" ry="5" fill={iconKey === 'tea_cup' ? '#10B981' : '#B45309'} stroke="#475569" strokeWidth="1.8" />
            {iconKey === 'tea_cup' && (
              <path d="M44 41C47 38 51 39 50 42C47 43 44 42 44 41Z" fill="#A7F3D0" />
            )}
          </g>
        );

      case 'sweets':
        return (
          <g>
            <ellipse cx="48" cy="60" rx="34" ry="12" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <circle cx="35" cy="52" r="8.5" fill="#9A3412" stroke="#431407" strokeWidth="1.8" />
            <circle cx="46" cy="47" r="8.5" fill="#B45309" stroke="#431407" strokeWidth="1.8" />
            <circle cx="39" cy="57" r="7.5" fill="#7C2D12" stroke="#431407" strokeWidth="1.8" />
            {/* Jalebi spiral */}
            <circle cx="60" cy="53" r="10" fill="#FB923C" stroke="#9A3412" strokeWidth="2" />
            <path d="M60 47C64 47 65 53 60 55C56 56 55 51 59 50C62 50 62 53 60 53" fill="none" stroke="#FFF7ED" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'oats_bowl':
        return (
          <g>
            <path d="M22 48H74C72 64 62 72 48 72C34 72 24 64 22 48Z" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2" />
            <ellipse cx="48" cy="48" rx="26" ry="9" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.8" />
            <circle cx="38" cy="47" r="2.8" fill="#16A34A" />
            <circle cx="48" cy="45" r="2.8" fill="#F97316" />
            <circle cx="57" cy="48" r="2.8" fill="#16A34A" />
            <circle cx="45" cy="51" r="2.4" fill="#EF4444" />
            <circle cx="54" cy="44" r="2" fill="#D97706" />
          </g>
        );

      case 'chilla_plate':
        return (
          <g>
            <ellipse cx="48" cy="58" rx="34" ry="13" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="45" cy="54" rx="23" ry="10.5" fill="#FBBF24" stroke="#92400E" strokeWidth="2" />
            <circle cx="36" cy="52" r="2" fill="#15803D" />
            <circle cx="48" cy="56" r="2" fill="#15803D" />
            <circle cx="54" cy="50" r="1.8" fill="#EA580C" />
            <circle cx="64" cy="49" r="7" fill="#22C55E" stroke="#166534" strokeWidth="1.8" />
          </g>
        );

      case 'idli_sambar':
        return (
          <g>
            <ellipse cx="48" cy="59" rx="35" ry="13" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="35" cy="54" rx="12" ry="8" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.8" />
            <ellipse cx="46" cy="48" rx="12" ry="8" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.8" />
            <path d="M53 48H73L70 60C68 62 58 62 56 60L53 48Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.8" />
            <ellipse cx="63" cy="48" rx="10" ry="3.8" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.6" />
          </g>
        );

      case 'curd_bowl':
        return (
          <g>
            <path d="M24 47H72C70 63 61 71 48 71C35 71 26 63 24 47Z" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2" />
            <ellipse cx="48" cy="47" rx="24" ry="8.5" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.8" />
            <path d="M39 47C44 43 52 43 57 47" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" fill="none" />
            <circle cx="45" cy="46" r="1.6" fill="#92400E" />
            <circle cx="51" cy="48" r="1.6" fill="#92400E" />
            <path d="M47 43C50 40 54 41 53 44" fill="#22C55E" />
          </g>
        );

      case 'eggs_plate':
        return (
          <g>
            <ellipse cx="48" cy="59" rx="33" ry="12" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="38" cy="53" rx="11" ry="13" transform="rotate(-14 38 53)" fill="#FFFFFF" stroke="#475569" strokeWidth="2" />
            <circle cx="38" cy="54" r="5" fill="#F59E0B" />
            <ellipse cx="58" cy="53" rx="11" ry="13" transform="rotate(14 58 53)" fill="#FFFFFF" stroke="#475569" strokeWidth="2" />
            <circle cx="58" cy="54" r="5" fill="#F59E0B" />
          </g>
        );

      case 'roti_sabzi':
        return (
          <g>
            <ellipse cx="48" cy="60" rx="35" ry="13" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="39" cy="55" rx="18" ry="10" fill="#FDE68A" stroke="#92400E" strokeWidth="1.8" />
            <ellipse cx="42" cy="51" rx="17" ry="9" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.8" />
            <circle cx="36" cy="50" r="1.6" fill="#15803D" />
            <circle cx="45" cy="52" r="1.6" fill="#15803D" />
            <path d="M55 46H74L71 58C69 60 60 60 58 58L55 46Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.8" />
            <ellipse cx="64.5" cy="46" rx="9.5" ry="3.8" fill="#22C55E" stroke="#166534" strokeWidth="1.6" />
          </g>
        );

      case 'dal_bowl':
        return (
          <g>
            <path d="M23 48H73C71 64 61 72 48 72C35 72 25 64 23 48Z" fill="#FED7AA" stroke="#9A3412" strokeWidth="2" />
            <ellipse cx="48" cy="48" rx="25" ry="8.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1.8" />
            <path d="M38 48C42 44 51 45 55 49" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" fill="none" />
            <circle cx="46" cy="46" r="2.2" fill="#16A34A" />
            <circle cx="53" cy="48" r="1.8" fill="#16A34A" />
          </g>
        );

      case 'rice_bowl':
        return (
          <g>
            <path d="M23 50H73C71 65 61 72 48 72C35 72 25 65 23 50Z" fill="#CBD5E1" stroke="#475569" strokeWidth="2" />
            <path d="M26 50C28 36 68 36 70 50Z" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.8" />
            <circle cx="42" cy="44" r="1.6" fill="#92400E" />
            <circle cx="51" cy="41" r="1.6" fill="#92400E" />
            <circle cx="56" cy="46" r="1.6" fill="#92400E" />
            <circle cx="46" cy="47" r="2" fill="#16A34A" />
          </g>
        );

      case 'salad_bowl':
        return (
          <g>
            <path d="M22 50H74C72 65 61 72 48 72C35 72 24 65 22 50Z" fill="#DCFCE7" stroke="#15803D" strokeWidth="2" />
            <circle cx="37" cy="45" r="8" fill="#4ADE80" stroke="#166534" strokeWidth="1.8" />
            <circle cx="50" cy="43" r="9" fill="#22C55E" stroke="#166534" strokeWidth="1.8" />
            <circle cx="61" cy="46" r="7.5" fill="#86EFAC" stroke="#166534" strokeWidth="1.8" />
            <circle cx="44" cy="48" r="4.5" fill="#EF4444" stroke="#991B1B" strokeWidth="1.5" />
            <circle cx="56" cy="49" r="4" fill="#FACC15" stroke="#A16207" strokeWidth="1.5" />
          </g>
        );

      case 'fruit_plate':
        return (
          <g>
            <ellipse cx="48" cy="61" rx="33" ry="11" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            {/* Apple */}
            <circle cx="39" cy="50" r="11.5" fill="#EF4444" stroke="#991B1B" strokeWidth="1.8" />
            <path d="M39 38V33" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
            <path d="M39 35C44 31 47 34 45 38" fill="#22C55E" stroke="#166534" strokeWidth="1.4" />
            {/* Guava */}
            <circle cx="59" cy="52" r="10.5" fill="#86EFAC" stroke="#166534" strokeWidth="1.8" />
            <circle cx="59" cy="52" r="5" fill="#FCA5A5" />
          </g>
        );

      case 'pickle_papad':
        return (
          <g>
            <ellipse cx="38" cy="54" rx="18" ry="12" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
            <circle cx="33" cy="52" r="1.4" fill="#78350F" />
            <circle cx="42" cy="56" r="1.4" fill="#78350F" />
            <circle cx="39" cy="49" r="1.4" fill="#78350F" />
            {/* Pickle jar */}
            <rect x="52" y="39" width="20" height="25" rx="5" fill="#FCA5A5" stroke="#991B1B" strokeWidth="2" />
            <rect x="50" y="34" width="24" height="6" rx="2" fill="#B91C1C" />
            <rect x="56" y="47" width="12" height="9" rx="2" fill="#FEF2F2" />
          </g>
        );

      case 'fried_snack':
        return (
          <g>
            <ellipse cx="48" cy="61" rx="33" ry="11" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            {/* Samosa triangles */}
            <path d="M27 59L41 36L54 59Z" fill="#F59E0B" stroke="#78350F" strokeWidth="2" strokeLinejoin="round" />
            <path d="M46 60L59 40L71 60Z" fill="#D97706" stroke="#78350F" strokeWidth="2" strokeLinejoin="round" />
            <path d="M35 52H45" stroke="#92400E" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );

      case 'smoothie_glass':
        return (
          <g>
            <path d="M55 24L50 38" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" />
            <path d="M35 36H61L57 69C56.5 71 39.5 71 39 69L35 36Z" fill="#F0FDFA" stroke="#0F766E" strokeWidth="2" />
            <path d="M37 44H59L56.5 67H39.5L37 44Z" fill="#99F6E4" />
            <circle cx="45" cy="52" r="2" fill="#0F766E" />
            <circle cx="51" cy="57" r="2" fill="#0F766E" />
            <circle cx="47" cy="61" r="1.5" fill="#0F766E" />
          </g>
        );

      case 'coconut_water':
        return (
          <g>
            <path d="M56 23L51 39" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" />
            <circle cx="48" cy="52" r="19" fill="#22C55E" stroke="#166534" strokeWidth="2" />
            <ellipse cx="48" cy="39" rx="11" ry="4.5" fill="#ECFDF5" stroke="#166534" strokeWidth="1.8" />
          </g>
        );

      case 'soup_bowl':
        return (
          <g>
            <path d="M42 24C40 28 44 30 42 34M53 23C51 27 55 29 53 33" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M23 48H73C71 64 61 71 48 71C35 71 25 64 23 48Z" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <ellipse cx="48" cy="48" rx="25" ry="8.5" fill="#FB923C" stroke="#9A3412" strokeWidth="1.8" />
            <circle cx="41" cy="48" r="2.2" fill="#FEF3C7" />
            <circle cx="51" cy="46" r="2.5" fill="#22C55E" />
            <circle cx="57" cy="49" r="2" fill="#FEF3C7" />
          </g>
        );

      case 'nuts_bowl':
        return (
          <g>
            <path d="M25 51H71C69 64 60 71 48 71C36 71 27 64 25 51Z" fill="#FEF3C7" stroke="#92400E" strokeWidth="2" />
            <ellipse cx="38" cy="47" rx="7" ry="4.5" transform="rotate(-25 38 47)" fill="#B45309" stroke="#451A03" strokeWidth="1.6" />
            <ellipse cx="50" cy="45" rx="7.5" ry="5" fill="#D97706" stroke="#451A03" strokeWidth="1.6" />
            <ellipse cx="60" cy="48" rx="7" ry="4.5" transform="rotate(20 60 48)" fill="#92400E" stroke="#451A03" strokeWidth="1.6" />
          </g>
        );

      case 'grilled_plate':
        return (
          <g>
            <ellipse cx="48" cy="60" rx="34" ry="12" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <rect x="28" y="42" width="24" height="17" rx="6" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
            <path d="M33 45L45 55M40 44L49 52" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
            <circle cx="62" cy="51" r="7" fill="#4ADE80" stroke="#166534" strokeWidth="1.8" />
            <circle cx="57" cy="56" r="4.5" fill="#EF4444" stroke="#991B1B" strokeWidth="1.5" />
          </g>
        );

      case 'toast_plate':
        return (
          <g>
            <ellipse cx="48" cy="62" rx="33" ry="10" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <rect x="30" y="37" width="36" height="24" rx="6" fill="#D97706" stroke="#78350F" strokeWidth="2" />
            <rect x="34" y="41" width="28" height="16" rx="3" fill="#FEF3C7" />
            <circle cx="42" cy="49" r="4" fill="#4ADE80" />
            <circle cx="53" cy="49" r="4" fill="#F87171" />
          </g>
        );

      case 'dhokla_plate':
        return (
          <g>
            <ellipse cx="48" cy="61" rx="33" ry="11" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
            <rect x="28" y="43" width="18" height="15" rx="3" fill="#FACC15" stroke="#A16207" strokeWidth="1.8" />
            <rect x="49" y="43" width="18" height="15" rx="3" fill="#FDE047" stroke="#A16207" strokeWidth="1.8" />
            <circle cx="35" cy="48" r="1.4" fill="#1E293B" />
            <circle cx="41" cy="52" r="1.4" fill="#15803D" />
            <circle cx="56" cy="49" r="1.4" fill="#1E293B" />
            <circle cx="61" cy="52" r="1.4" fill="#15803D" />
          </g>
        );

      default:
        return (
          <g>
            <circle cx="48" cy="50" r="22" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2" />
            <circle cx="48" cy="50" r="14" fill="#FFFFFF" />
          </g>
        );
    }
  };

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center rounded-2xl bg-[#F8FAFC] dark:bg-[#141416] border border-slate-900/[0.05] dark:border-[#1F1F1F] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 96 90" fill="none" className="w-full h-full p-1">
        {renderArt()}
      </svg>
    </div>
  );
};
