import React from 'react';
import { Member } from '../types';

export type AvatarArchetype =
  | 'senior_male'
  | 'senior_female'
  | 'adult_male'
  | 'adult_female'
  | 'young_male'
  | 'young_female'
  | 'child_boy'
  | 'child_girl'
  | 'neutral';

interface MemberAvatarProps {
  member?:
    | (Partial<Pick<Member, 'name' | 'gender' | 'dob' | 'relation' | 'avatarUrl'>> & {
        ageGroup?: 'senior' | 'adult' | 'young' | 'child' | 'unknown';
      })
    | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isSelected?: boolean;
  animated?: boolean;
  className?: string;
}

const FEMALE_RELATIONS = [
  'mother',
  'mom',
  'mummy',
  'maa',
  'ma',
  'grandmother',
  'dadi',
  'dadiji',
  'nani',
  'naniji',
  'sister',
  'didi',
  'behen',
  'wife',
  'daughter',
  'beti',
  'aunt',
  'aunty',
  'bua',
  'mausi',
  'chachi',
  'mami',
  'girl',
  'female',
];

const MALE_RELATIONS = [
  'father',
  'papa',
  'dad',
  'pitaji',
  'grandfather',
  'dada',
  'dadaji',
  'nana',
  'nanaji',
  'brother',
  'bhai',
  'bhaiya',
  'husband',
  'son',
  'beta',
  'uncle',
  'chacha',
  'mama',
  'tau',
  'boy',
  'male',
];

const SENIOR_RELATIONS = [
  'grandfather',
  'dada',
  'dadaji',
  'nana',
  'nanaji',
  'grandmother',
  'dadi',
  'dadiji',
  'nani',
  'naniji',
  'elder',
  'senior',
];

const MIDDLE_ADULT_RELATIONS = [
  'father',
  'papa',
  'dad',
  'pitaji',
  'mother',
  'mom',
  'mummy',
  'maa',
  'uncle',
  'chacha',
  'mama',
  'tau',
  'aunt',
  'aunty',
  'bua',
  'mausi',
  'chachi',
  'mami',
];

const CHILD_RELATIONS = ['son', 'daughter', 'beta', 'beti', 'child', 'kid', 'baby', 'boy', 'girl'];

const matchesWord = (text: string, words: string[]) => {
  const lower = text.toLowerCase();
  return words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower));
};

export function computeAgeFromDob(dob?: string): number | null {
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
    const m = now.getMonth() - parsed.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < parsed.getDate())) {
      age -= 1;
    }
  }

  if (age < 0 || age > 120) return null;
  return age;
}

export function resolveAvatarArchetype(
  member?:
    | (Partial<Pick<Member, 'name' | 'gender' | 'dob' | 'relation'>> & {
        ageGroup?: 'senior' | 'adult' | 'young' | 'child' | 'unknown';
      })
    | null
): AvatarArchetype {
  if (!member) return 'neutral';

  const relationAndName = `${member.relation || ''} ${member.name || ''}`.trim();

  // 1. Resolve gender (respect explicit 'female' / 'other', and infer female from relation if default 'male' was saved)
  let resolvedGender: 'male' | 'female' | 'other' = member.gender || 'male';
  if (resolvedGender === 'male' && matchesWord(relationAndName, FEMALE_RELATIONS)) {
    resolvedGender = 'female';
  } else if (!member.gender) {
    if (matchesWord(relationAndName, FEMALE_RELATIONS)) resolvedGender = 'female';
    else if (matchesWord(relationAndName, MALE_RELATIONS)) resolvedGender = 'male';
  }

  if (resolvedGender === 'other') return 'neutral';

  // 2. Resolve age bracket from DOB first, then ageGroup, then fallback to relation keywords
  let age = computeAgeFromDob(member.dob);
  if (age === null && member.ageGroup && member.ageGroup !== 'unknown') {
    if (member.ageGroup === 'senior') age = 70;
    else if (member.ageGroup === 'adult') age = 48;
    else if (member.ageGroup === 'young') age = 28;
    else if (member.ageGroup === 'child') age = 10;
  }
  if (age === null) {
    if (matchesWord(relationAndName, SENIOR_RELATIONS)) {
      age = 70;
    } else if (matchesWord(relationAndName, MIDDLE_ADULT_RELATIONS)) {
      age = 48;
    } else if (matchesWord(relationAndName, CHILD_RELATIONS)) {
      age = 10;
    } else {
      age = 28;
    }
  }

  if (age >= 60) {
    return resolvedGender === 'female' ? 'senior_female' : 'senior_male';
  }
  if (age >= 38) {
    return resolvedGender === 'female' ? 'adult_female' : 'adult_male';
  }
  if (age < 15) {
    return resolvedGender === 'female' ? 'child_girl' : 'child_boy';
  }
  return resolvedGender === 'female' ? 'young_female' : 'young_male';
}

const ARCHETYPE_BG: Record<AvatarArchetype, string> = {
  senior_male: 'bg-[#E6EFEA] dark:bg-[#16221C]',
  senior_female: 'bg-[#EFEAF6] dark:bg-[#211A2B]',
  adult_male: 'bg-[#E5EFF7] dark:bg-[#14202C]',
  adult_female: 'bg-[#F8EAE6] dark:bg-[#2A1B19]',
  young_male: 'bg-[#E2F5F2] dark:bg-[#112624]',
  young_female: 'bg-[#F7EDE4] dark:bg-[#291F18]',
  child_boy: 'bg-[#E3F1FA] dark:bg-[#13232F]',
  child_girl: 'bg-[#FCEBF0] dark:bg-[#2C1820]',
  neutral: 'bg-[#E6F7F5] dark:bg-[#132624]',
};

function computeStaggerSeconds(seedText: string): number {
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 97;
  }
  return Number(((hash % 36) * 0.14).toFixed(2));
}

const AvatarPortraitSvg: React.FC<{
  archetype: AvatarArchetype;
  animated?: boolean;
  delaySec?: number;
}> = ({ archetype, animated = false, delaySec = 0 }) => {
  const headClass = animated ? 'avatar-head-live' : undefined;
  const eyeClass = animated ? 'avatar-eyes-live' : undefined;
  const smileClass = animated ? 'avatar-smile-live' : undefined;

  const headStyle = animated ? { animationDelay: `${delaySec}s` } : undefined;
  const eyeStyle = animated ? { animationDelay: `${(delaySec + 0.4).toFixed(2)}s` } : undefined;
  const smileStyle = animated ? { animationDelay: `${(delaySec + 1.1).toFixed(2)}s` } : undefined;

  switch (archetype) {
    case 'senior_male':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Shoulders / Kurta */}
          <path d="M12 64C12 52.5 21 46 32 46C43 46 52 52.5 52 64" fill="#64748B" />
          <path d="M27 46L32 54L37 46" fill="#E2E8F0" />
          {/* Neck */}
          <rect x="27.5" y="39" width="9" height="9" rx="4" fill="#E2A985" />
          <g className={headClass} style={headStyle}>
            {/* Ears */}
            <circle cx="19" cy="30" r="3.4" fill="#E2A985" />
            <circle cx="45" cy="30" r="3.4" fill="#E2A985" />
            {/* Face */}
            <ellipse cx="32" cy="29" rx="13" ry="14.5" fill="#F0BC98" />
            {/* Silver Hair (sides + light top) */}
            <path d="M19 27C19 18.5 24.5 14 32 14C39.5 14 45 18.5 45 27C43.5 21.5 39 18.5 32 18.5C25 18.5 20.5 21.5 19 27Z" fill="#CBD5E1" />
            <path d="M18.5 26C18.5 21 20.8 18 22.5 17.5V26.5C21 26.5 19.5 26.4 18.5 26Z" fill="#CBD5E1" />
            <path d="M45.5 26C45.5 21 43.2 18 41.5 17.5V26.5C43 26.5 44.5 26.4 45.5 26Z" fill="#CBD5E1" />
            {/* White Beard & Mustache */}
            <path d="M21 34C22 41.5 26.5 44.5 32 44.5C37.5 44.5 42 41.5 43 34C40.5 36.2 36.8 36.5 32 36.5C27.2 36.5 23.5 36.2 21 34Z" fill="#E2E8F0" />
            <path d="M26.5 35.5C28.5 34.2 30.8 34.2 32 35C33.2 34.2 35.5 34.2 37.5 35.5" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
            {/* Glasses */}
            <circle cx="26.5" cy="28.5" r="3.8" stroke="#334155" strokeWidth="1.5" fill="white" fillOpacity="0.35" />
            <circle cx="37.5" cy="28.5" r="3.8" stroke="#334155" strokeWidth="1.5" fill="white" fillOpacity="0.35" />
            <path d="M30.3 28.5H33.7" stroke="#334155" strokeWidth="1.5" />
            {/* Blinking Eyes */}
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="26.5" cy="28.5" r="1.25" fill="#1E293B" />
              <circle cx="37.5" cy="28.5" r="1.25" fill="#1E293B" />
            </g>
            {/* Gentle smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M29 38.2C30.5 39.6 33.5 39.6 35 38.2" stroke="#9A5B3C" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'senior_female':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Shoulders / Saree */}
          <path d="M12 64C12 52.5 21 46 32 46C43 46 52 52.5 52 64" fill="#0D9488" />
          <path d="M22 48.5L36 64H45L29 46.5" fill="#14B8A6" opacity="0.65" />
          {/* Neck */}
          <rect x="28" y="39" width="8" height="9" rx="4" fill="#E4AD8A" />
          <g className={headClass} style={headStyle}>
            {/* Top Silver Bun */}
            <circle cx="32" cy="12" r="6.5" fill="#CBD5E1" />
            {/* Hair Back */}
            <ellipse cx="32" cy="26" rx="15" ry="14" fill="#CBD5E1" />
            {/* Face */}
            <ellipse cx="32" cy="29.5" rx="12.2" ry="13.5" fill="#F2BF9E" />
            {/* Silver Parted Hair */}
            <path d="M19.5 27C20 19.5 25 15.5 32 15.5C39 15.5 44 19.5 44.5 27C41 22 36.5 20.5 32 20.5C27.5 20.5 23 22 19.5 27Z" fill="#CBD5E1" />
            {/* Bindi */}
            <circle cx="32" cy="24.2" r="1.3" fill="#DC2626" />
            {/* Glasses */}
            <circle cx="26.8" cy="29" r="3.5" stroke="#475569" strokeWidth="1.4" fill="white" fillOpacity="0.3" />
            <circle cx="37.2" cy="29" r="3.5" stroke="#475569" strokeWidth="1.4" fill="white" fillOpacity="0.3" />
            <path d="M30.3 29H33.7" stroke="#475569" strokeWidth="1.4" />
            {/* Blinking Eyes */}
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="26.8" cy="29" r="1.25" fill="#1E293B" />
              <circle cx="37.2" cy="29" r="1.25" fill="#1E293B" />
            </g>
            {/* Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M28.5 36.2C30.3 38 33.7 38 35.5 36.2" stroke="#9A5B3C" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'adult_male':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Shoulders / Collared Shirt */}
          <path d="M11 64C11 52 20.5 45.5 32 45.5C43.5 45.5 53 52 53 64" fill="#2563EB" />
          <path d="M26.5 45.5L32 53L37.5 45.5" fill="#EFF6FF" />
          {/* Neck */}
          <rect x="27.5" y="38.5" width="9" height="9" rx="4" fill="#DA9B74" />
          <g className={headClass} style={headStyle}>
            {/* Ears */}
            <circle cx="19" cy="29.5" r="3.3" fill="#DA9B74" />
            <circle cx="45" cy="29.5" r="3.3" fill="#DA9B74" />
            {/* Face */}
            <ellipse cx="32" cy="29" rx="13" ry="14" fill="#E8B08A" />
            {/* Neat Dark Hair with subtle grey temples */}
            <path d="M18.8 27C18.8 17.5 24 13 32 13C40 13 45.2 17.5 45.2 27C43.2 21.5 39 18.8 32 18.8C25 18.8 20.8 21.5 18.8 27Z" fill="#1E293B" />
            <path d="M19 24.5C19.5 23 20.5 22 21.5 22V26.5H19V24.5Z" fill="#94A3B8" />
            <path d="M45 24.5C44.5 23 43.5 22 42.5 22V26.5H45V24.5Z" fill="#94A3B8" />
            {/* Brows & Blinking Eyes */}
            <path d="M24 25.5H29" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M35 25.5H40" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="26.5" cy="28.5" r="1.4" fill="#0F172A" />
              <circle cx="37.5" cy="28.5" r="1.4" fill="#0F172A" />
            </g>
            {/* Classic Mustache */}
            <path d="M26.5 34.8C28.5 33 30.8 33.2 32 34.2C33.2 33.2 35.5 33 37.5 34.8" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
            {/* Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M29 37.5C30.6 38.9 33.4 38.9 35 37.5" stroke="#8C4E32" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'adult_female':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Low Hair Bun */}
          <circle cx="32" cy="40" r="11" fill="#1E293B" />
          {/* Shoulders / Kurta */}
          <path d="M12 64C12 52.5 21 46 32 46C43 46 52 52.5 52 64" fill="#E11D48" />
          <path d="M26 46.5C28.5 51 35.5 51 38 46.5" stroke="#FDA4AF" strokeWidth="2.2" strokeLinecap="round" />
          {/* Neck */}
          <rect x="28" y="39" width="8" height="9" rx="4" fill="#DFA27C" />
          <g className={headClass} style={headStyle}>
            {/* Hair Frame */}
            <ellipse cx="32" cy="26.5" rx="14.8" ry="14.5" fill="#1E293B" />
            {/* Face */}
            <ellipse cx="32" cy="29.5" rx="12" ry="13.2" fill="#EEB894" />
            {/* Parted Dark Hair */}
            <path d="M19.8 27C20.5 19.2 25.2 15.2 32 15.2C38.8 15.2 43.5 19.2 44.2 27C40.8 21.8 36.2 20 32 20C27.8 20 23.2 21.8 19.8 27Z" fill="#1E293B" />
            {/* Bindi */}
            <circle cx="32" cy="24.2" r="1.35" fill="#DC2626" />
            {/* Earrings */}
            <circle cx="19.5" cy="33" r="1.6" fill="#F59E0B" />
            <circle cx="44.5" cy="33" r="1.6" fill="#F59E0B" />
            {/* Blinking Eyes */}
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="26.8" cy="29" r="1.4" fill="#0F172A" />
              <circle cx="37.2" cy="29" r="1.4" fill="#0F172A" />
            </g>
            {/* Warm Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M28.3 35.8C30.2 37.8 33.8 37.8 35.7 35.8" stroke="#9A4E37" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'young_male':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Shoulders / Teal Tee */}
          <path d="M12 64C12 52.5 21 46 32 46C43 46 52 52.5 52 64" fill="#0D9488" />
          <path d="M26 46.5C28 50.5 36 50.5 38 46.5" fill="#CCFBF1" />
          {/* Neck */}
          <rect x="27.8" y="38.5" width="8.4" height="9" rx="4" fill="#DFA27C" />
          <g className={headClass} style={headStyle}>
            {/* Ears */}
            <circle cx="19.4" cy="29.5" r="3.2" fill="#DFA27C" />
            <circle cx="44.6" cy="29.5" r="3.2" fill="#DFA27C" />
            {/* Face */}
            <ellipse cx="32" cy="29" rx="12.5" ry="13.8" fill="#F0BA95" />
            {/* Modern Styled Dark Hair */}
            <path d="M19 27C18.6 17.5 24 12.5 32.5 12.5C40.5 12.5 45.2 17.5 45 27C43 21.5 39 19 32 19.5C26 19.8 21.2 21.5 19 27Z" fill="#0F172A" />
            <path d="M25 14.5C29 12.2 35.5 12.2 40 15.5" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
            {/* Brows & Blinking Eyes */}
            <path d="M24.2 25.5H29" stroke="#1E293B" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M35 25.5H39.8" stroke="#1E293B" strokeWidth="1.4" strokeLinecap="round" />
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="26.6" cy="28.6" r="1.45" fill="#0F172A" />
              <circle cx="37.4" cy="28.6" r="1.45" fill="#0F172A" />
            </g>
            {/* Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M28.2 35.5C30.2 37.8 33.8 37.8 35.8 35.5" stroke="#8C4E32" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'young_female':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Flowing Shoulder-Length Hair Back */}
          <path d="M16 30C16 18 22.5 12.5 32 12.5C41.5 12.5 48 18 48 30V48C48 50 45 51 42 50H22C19 51 16 50 16 48V30Z" fill="#1E293B" />
          {/* Shoulders / Top */}
          <path d="M13 64C13 52.5 21.5 46.5 32 46.5C42.5 46.5 51 52.5 51 64" fill="#F97316" />
          {/* Neck */}
          <rect x="28.2" y="39" width="7.6" height="9" rx="3.8" fill="#E3A782" />
          <g className={headClass} style={headStyle}>
            {/* Face */}
            <ellipse cx="32" cy="29.5" rx="11.8" ry="13" fill="#F3C09D" />
            {/* Swept Front Hair */}
            <path d="M20 27.5C21 19 26 15.5 32 15.5C38 15.5 43 19 44 27.5C40.5 22 36.5 20.2 31.5 20.5C26.8 20.8 22.5 22.8 20 27.5Z" fill="#1E293B" />
            {/* Blinking Eyes */}
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="27" cy="29" r="1.45" fill="#0F172A" />
              <circle cx="37" cy="29" r="1.45" fill="#0F172A" />
            </g>
            {/* Rosy cheeks */}
            <circle cx="23.5" cy="33" r="2" fill="#FDA4AF" opacity="0.45" />
            <circle cx="40.5" cy="33" r="2" fill="#FDA4AF" opacity="0.45" />
            {/* Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M28.5 35.6C30.4 37.6 33.6 37.6 35.5 35.6" stroke="#9A4E37" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'child_boy':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Shoulders / Playful T-shirt */}
          <path d="M15 64C15 53.5 22.5 48 32 48C41.5 48 49 53.5 49 64" fill="#FF6B2B" />
          <path d="M27 48.2C29 51.5 35 51.5 37 48.2" fill="#FFEDD5" />
          {/* Neck */}
          <rect x="28.5" y="41" width="7" height="8" rx="3.5" fill="#E3A884" />
          <g className={headClass} style={headStyle}>
            {/* Ears */}
            <circle cx="20.2" cy="31.5" r="3" fill="#E3A884" />
            <circle cx="43.8" cy="31.5" r="3" fill="#E3A884" />
            {/* Round Youthful Face */}
            <circle cx="32" cy="31" r="12.2" fill="#F4C3A1" />
            {/* Tousled Hair */}
            <path d="M19.8 29C19.8 20.5 24.8 16 32 16C39.2 16 44.2 20.5 44.2 29C42 23.5 37.5 21.5 32 22C26.5 22.5 22 24 19.8 29Z" fill="#1E293B" />
            <path d="M28 16.5C30 13.5 34.5 13.8 36 16.8" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
            {/* Bright Blinking Eyes */}
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="27.2" cy="30.5" r="1.6" fill="#0F172A" />
              <circle cx="36.8" cy="30.5" r="1.6" fill="#0F172A" />
            </g>
            {/* Rosy Cheeks */}
            <circle cx="23.8" cy="34" r="2.1" fill="#FB7185" opacity="0.35" />
            <circle cx="40.2" cy="34" r="2.1" fill="#FB7185" opacity="0.35" />
            {/* Big Happy Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M28 36C30.2 38.6 33.8 38.6 36 36" stroke="#8C4E32" strokeWidth="1.7" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'child_girl':
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Shoulders / Dress */}
          <path d="M15 64C15 53.5 22.5 48 32 48C41.5 48 49 53.5 49 64" fill="#EC4899" />
          <path d="M27 48.2C29 51.5 35 51.5 37 48.2" fill="#FCE7F3" />
          {/* Neck */}
          <rect x="28.5" y="41" width="7" height="8" rx="3.5" fill="#E3A884" />
          <g className={headClass} style={headStyle}>
            {/* Twin Pigtails */}
            <circle cx="17" cy="26" r="6" fill="#1E293B" />
            <circle cx="47" cy="26" r="6" fill="#1E293B" />
            {/* Teal Hair Ties */}
            <circle cx="21" cy="25" r="2.1" fill="#14B8A6" />
            <circle cx="43" cy="25" r="2.1" fill="#14B8A6" />
            {/* Round Youthful Face */}
            <circle cx="32" cy="31" r="12" fill="#F5C5A5" />
            {/* Cute Bangs */}
            <path d="M20 29C20.5 20.5 25 16.5 32 16.5C39 16.5 43.5 20.5 44 29C40.5 23.5 36.2 21.8 32 21.8C27.8 21.8 23.5 23.5 20 29Z" fill="#1E293B" />
            {/* Blinking Eyes */}
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="27.2" cy="30.5" r="1.6" fill="#0F172A" />
              <circle cx="36.8" cy="30.5" r="1.6" fill="#0F172A" />
            </g>
            {/* Rosy Cheeks */}
            <circle cx="23.8" cy="34" r="2.2" fill="#FB7185" opacity="0.4" />
            <circle cx="40.2" cy="34" r="2.2" fill="#FB7185" opacity="0.4" />
            {/* Big Happy Smile */}
            <g className={smileClass} style={smileStyle}>
              <path d="M28 36C30.2 38.6 33.8 38.6 36 36" stroke="#8C4E32" strokeWidth="1.7" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 'neutral':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          <path d="M13 64C13 52.5 21.5 46.5 32 46.5C42.5 46.5 51 52.5 51 64" fill="#0D9488" />
          <rect x="28" y="39" width="8" height="9" rx="4" fill="#E0A580" />
          <g className={headClass} style={headStyle}>
            <ellipse cx="32" cy="29" rx="12.2" ry="13.2" fill="#F0BC98" />
            <path d="M19.5 27.5C19.5 18.5 24.5 14 32 14C39.5 14 44.5 18.5 44.5 27.5C41.5 22 37 20 32 20C27 20 22.5 22 19.5 27.5Z" fill="#334155" />
            <g className={eyeClass} style={eyeStyle}>
              <circle cx="27" cy="29" r="1.4" fill="#0F172A" />
              <circle cx="37" cy="29" r="1.4" fill="#0F172A" />
            </g>
            <g className={smileClass} style={smileStyle}>
              <path d="M28.5 35.8C30.4 37.6 33.6 37.6 35.5 35.8" stroke="#8C4E32" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );
  }
};

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
};

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  member,
  size = 'md',
  isSelected = false,
  animated = false,
  className = '',
}) => {
  const archetype = resolveAvatarArchetype(member);
  const bgClass = ARCHETYPE_BG[archetype];
  const sizeClass = SIZE_CLASSES[size];
  const delaySec = computeStaggerSeconds(`${member?.name || ''}:${member?.relation || ''}:${archetype}`);

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden flex items-center justify-center shrink-0 select-none transition-transform ${bgClass} ${
        isSelected
          ? 'ring-2 ring-[#14B8A6] ring-offset-2 ring-offset-white dark:ring-offset-[#0D0D0D]'
          : 'ring-1 ring-slate-900/[0.08] dark:ring-white/15'
      } ${className}`}
      aria-label={member?.name ? `${member.name} profile picture` : 'Profile picture'}
    >
      {member?.avatarUrl ? (
        <img
          src={member.avatarUrl}
          alt={member?.name || 'Member'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <AvatarPortraitSvg archetype={archetype} animated={animated} delaySec={delaySec} />
      )}
    </div>
  );
};
