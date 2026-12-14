import { ChevronRight } from 'lucide-react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Medicine, Member, Reading, TreeOverviewMember, TreeOverviewStatus } from '../types';
import { computeAgeFromDob, MemberAvatar } from './MemberAvatar';

export type TreeCanvasMember = Member | TreeOverviewMember;

export interface MemberStatusCloud {
  emoji: string;
  label: string;
  tone: 'optimal' | 'watch' | 'alert' | 'meds' | 'neutral';
}

function isOverviewMember(m: TreeCanvasMember): m is TreeOverviewMember {
  return 'overviewStatus' in m;
}

export function computeOverviewStatusCloud(status: TreeOverviewStatus): MemberStatusCloud {
  switch (status) {
    case 'optimal':
      return { emoji: '💚', label: 'Feeling great', tone: 'optimal' };
    case 'watch':
      return { emoji: '🌤️', label: 'Needs check-in', tone: 'watch' };
    case 'critical':
      return { emoji: '🚨', label: 'Check in soon', tone: 'alert' };
    case 'awaiting':
    default:
      return { emoji: '🌱', label: 'Tracking', tone: 'neutral' };
  }
}

export function computeMemberStatusCloud(
  member: Member,
  readings: Reading[],
  medicines: Medicine[]
): MemberStatusCloud {
  const memberReadings = readings
    .filter((r) => r.memberId === member.id)
    .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
  const memberMeds = medicines.filter((m) => m.memberId === member.id);

  if (memberReadings.length === 0) {
    if (memberMeds.length > 0) {
      return {
        emoji: '💊',
        label: `${memberMeds.length} ${memberMeds.length === 1 ? 'med' : 'meds'}`,
        tone: 'meds',
      };
    }
    return {
      emoji: '☁️',
      label: 'Log 1st check',
      tone: 'neutral',
    };
  }

  const latest = memberReadings[0];
  const latestBp = memberReadings.find((r) => r.type === 'bp');
  const latestSugar = memberReadings.find((r) => r.type === 'sugar');

  if (latest.status === 'red') {
    if (latest.type === 'bp') {
      return { emoji: '🚨', label: 'High BP', tone: 'alert' };
    }
    if (latest.type === 'sugar') {
      return { emoji: '🚨', label: 'High Sugar', tone: 'alert' };
    }
    return { emoji: '🚨', label: 'Needs check', tone: 'alert' };
  }

  if (latest.status === 'amber' || latest.status === 'yellow') {
    if (latest.type === 'bp') {
      return { emoji: '🌤️', label: 'Watching BP', tone: 'watch' };
    }
    if (latest.type === 'sugar') {
      return { emoji: '🌤️', label: 'Watching Sugar', tone: 'watch' };
    }
    return { emoji: '🌤️', label: 'Keep watching', tone: 'watch' };
  }

  if (latestBp && latestBp.systolic && latestBp.diastolic && latest.id === latestBp.id) {
    return {
      emoji: '✨',
      label: `BP ${latestBp.systolic}/${latestBp.diastolic}`,
      tone: 'optimal',
    };
  }

  if (latestSugar && latestSugar.sugar && latest.id === latestSugar.id) {
    return {
      emoji: '💚',
      label: `Sugar ${latestSugar.sugar}`,
      tone: 'optimal',
    };
  }

  if (memberMeds.length > 0) {
    return {
      emoji: '💊',
      label: `${memberMeds.length} ${memberMeds.length === 1 ? 'med' : 'meds'}`,
      tone: 'meds',
    };
  }

  return {
    emoji: '💚',
    label: 'Optimal',
    tone: 'optimal',
  };
}

export const STATUS_CLOUD_STYLES: Record<MemberStatusCloud['tone'], string> = {
  optimal:
    'bg-[#ECFDF5] dark:bg-[#052E2B] text-[#047857] dark:text-[#34D399] border-[#10B981]/30 dark:border-[#14B8A6]/40',
  watch:
    'bg-[#FFFBEB] dark:bg-[#2A1E08] text-[#B45309] dark:text-[#FBBF24] border-[#F59E0B]/35 dark:border-[#F59E0B]/40',
  alert:
    'bg-[#FEF2F2] dark:bg-[#2C1013] text-[#B91C1C] dark:text-[#FCA5A5] border-[#EF4444]/35 dark:border-[#EF4444]/40',
  meds:
    'bg-[#EFF6FF] dark:bg-[#0F1E36] text-[#1D4ED8] dark:text-[#60A5FA] border-[#3B82F6]/30 dark:border-[#3B82F6]/40',
  neutral:
    'bg-[#F8FAFC] dark:bg-[#171719] text-[#475569] dark:text-[#A1A1AA] border-slate-900/[0.1] dark:border-[#2C2C2E]',
};

export interface MobileMemberVitalSummary {
  dotClass: string;
  subtitle: string;
  subtitleClass: string;
  pillText: string;
  pillClass: string;
}

export function computeMemberMobileVitalSummary(
  member: TreeCanvasMember,
  readings: Reading[],
  medicines: Medicine[],
  privacyMode = false
): MobileMemberVitalSummary {
  const isOverview = isOverviewMember(member);
  const memberReadings = readings
    .filter((r) => r.memberId === member.id)
    .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
  const memberMeds = medicines.filter((m) => m.memberId === member.id);

  if (privacyMode && isOverview && !(member.isSelf && memberReadings.length > 0)) {
    switch (member.overviewStatus) {
      case 'optimal':
        return {
          dotClass: 'bg-emerald-500',
          subtitle: 'Optimal',
          subtitleClass: 'text-emerald-600 dark:text-emerald-400',
          pillText: 'Optimal',
          pillClass:
            'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
        };
      case 'watch':
        return {
          dotClass: 'bg-amber-500',
          subtitle: 'Watch',
          subtitleClass: 'text-amber-600 dark:text-amber-400',
          pillText: 'Watch',
          pillClass:
            'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
        };
      case 'critical':
        return {
          dotClass: 'bg-red-500',
          subtitle: 'Alert',
          subtitleClass: 'text-red-600 dark:text-red-400',
          pillText: 'Alert',
          pillClass:
            'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200/70 dark:border-red-800/60',
        };
      case 'awaiting':
      default:
        return {
          dotClass: 'bg-slate-300 dark:bg-neutral-600',
          subtitle: 'No vitals yet',
          subtitleClass: 'text-slate-400 dark:text-neutral-500',
          pillText: 'No vitals',
          pillClass:
            'bg-slate-100 dark:bg-[#171719] text-slate-500 dark:text-neutral-400 border-slate-200/70 dark:border-[#262626]',
        };
    }
  }

  if (memberReadings.length === 0) {
    if (memberMeds.length > 0) {
      const medLabel = `${memberMeds.length} ${memberMeds.length === 1 ? 'med' : 'meds'}`;
      return {
        dotClass: 'bg-slate-300 dark:bg-neutral-600',
        subtitle: medLabel,
        subtitleClass: 'text-slate-500 dark:text-neutral-400',
        pillText: medLabel,
        pillClass:
          'bg-slate-100 dark:bg-[#171719] text-slate-600 dark:text-neutral-300 border-slate-200/70 dark:border-[#262626]',
      };
    }
    return {
      dotClass: 'bg-slate-300 dark:bg-neutral-600',
      subtitle: 'No vitals yet',
      subtitleClass: 'text-slate-400 dark:text-neutral-500',
      pillText: 'No vitals',
      pillClass:
        'bg-slate-100 dark:bg-[#171719] text-slate-500 dark:text-neutral-400 border-slate-200/70 dark:border-[#262626]',
    };
  }

  const latest = memberReadings[0];
  let valueLabel = '';
  if (latest.type === 'bp' && latest.systolic && latest.diastolic) {
    valueLabel = `${latest.systolic}/${latest.diastolic}`;
  } else if (latest.type === 'sugar' && latest.sugar) {
    valueLabel = `${latest.sugar} mg/dL`;
  } else if (latest.type === 'weight' && latest.weightKg) {
    valueLabel = `${latest.weightKg} kg`;
  } else if (latest.type === 'pulse' && latest.pulse) {
    valueLabel = `${latest.pulse} bpm`;
  }

  if (latest.status === 'red') {
    const text = valueLabel ? `${valueLabel} · Alert` : 'Alert';
    return {
      dotClass: 'bg-red-500',
      subtitle: text,
      subtitleClass: 'text-red-600 dark:text-red-400',
      pillText: valueLabel || 'Alert',
      pillClass:
        'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200/70 dark:border-red-800/60',
    };
  }

  if (latest.status === 'amber' || latest.status === 'yellow') {
    const text = valueLabel ? `${valueLabel} · Watch` : 'Watch';
    return {
      dotClass: 'bg-amber-500',
      subtitle: text,
      subtitleClass: 'text-amber-600 dark:text-amber-400',
      pillText: valueLabel || 'Watch',
      pillClass:
        'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    };
  }

  const text = valueLabel ? `${valueLabel} · Optimal` : 'Optimal';
  return {
    dotClass: 'bg-emerald-500',
    subtitle: text,
    subtitleClass: 'text-emerald-600 dark:text-emerald-400',
    pillText: valueLabel || 'Optimal',
    pillClass:
      'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
  };
}

type TierKey = 'grandparents' | 'parents' | 'core' | 'children';

const TIER_LABELS: Record<TierKey, string> = {
  grandparents: 'Grandparents',
  parents: 'Parents',
  core: 'Self & Siblings',
  children: 'Children & Others',
};

const GRANDPARENT_RE =
  /\b(grandparent|grandfather|grandmother|grandpa|grandma|dada|dadi|dadaji|dadiji|nana|nani|nanaji|naniji)\b/i;
const PARENT_RE =
  /\b(father|mother|papa|mummy|mom|dad|maa|ma|pitaji|uncle|aunt|aunty|chacha|chachi|mama|mami|tau|tai|bua|mausi|father-in-law|mother-in-law)\b/i;
const CORE_RE =
  /\b(self|manager|spouse|wife|husband|brother|sister|bhai|bhaiya|didi|behen|cousin|partner)\b/i;
const CHILD_RE =
  /\b(son|daughter|beta|beti|child|kid|baby|grandson|granddaughter|nephew|niece)\b/i;

function classifyMemberTier(member: TreeCanvasMember, managerMemberId?: string): TierKey {
  if (isOverviewMember(member) && member.isManager) return 'core';
  if (managerMemberId && member.id === managerMemberId) return 'core';
  const text = `${member.relation || ''} ${member.name || ''}`;
  if (GRANDPARENT_RE.test(text)) return 'grandparents';
  if (PARENT_RE.test(text)) return 'parents';
  if (CHILD_RE.test(text)) return 'children';
  if (CORE_RE.test(text)) return 'core';

  if (isOverviewMember(member)) {
    if (member.ageGroup === 'senior') return 'parents';
    if (member.ageGroup === 'child') return 'children';
    return 'core';
  }

  const age = computeAgeFromDob(member.dob);
  if (age !== null) {
    if (age >= 68) return 'grandparents';
    if (age >= 46) return 'parents';
    if (age < 18) return 'children';
  }
  return 'core';
}

function isMaleLike(m: TreeCanvasMember): boolean {
  if (m.gender === 'male') return true;
  if (m.gender === 'female') return false;
  return /\b(father|papa|dad|dada|nana|brother|son|husband|uncle)\b/i.test(
    `${m.relation} ${m.name}`
  );
}

function sortPairTier<T extends TreeCanvasMember>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const aMale = isMaleLike(a) ? 0 : 1;
    const bMale = isMaleLike(b) ? 0 : 1;
    if (aMale !== bMale) return aMale - bMale;
    return a.name.localeCompare(b.name);
  });
}

function sortCoreTierCentered<T extends TreeCanvasMember>(
  list: T[],
  managerMemberId?: string
): T[] {
  if (list.length <= 1) return list;
  const manager =
    list.find((m) => isOverviewMember(m) && m.isManager) ||
    list.find((m) => m.id === managerMemberId) ||
    list.find((m) => /\b(self|manager)\b/i.test(m.relation || '')) ||
    list[0];
  const others = list.filter((m) => m.id !== manager.id);

  // Balance siblings / spouse symmetrically to left and right of Manager
  const left: T[] = [];
  const right: T[] = [];
  others.forEach((m, idx) => {
    if (idx % 2 === 0) left.push(m);
    else right.push(m);
  });

  return [...left, manager, ...right];
}

interface NodeRect {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  centerX: number;
  midY: number;
  hasBottomBadge: boolean;
}

interface ConnectorGeometry {
  width: number;
  height: number;
  paths: string[];
}

export interface FamilyTreeCanvasProps<T extends TreeCanvasMember = TreeCanvasMember> {
  members: T[];
  readings: Reading[];
  medicines: Medicine[];
  managerMemberId?: string;
  selectedMemberId: string | null;
  onSelectMember: (member: T) => void;
  privacyMode?: boolean;
}

export function FamilyTreeCanvas<T extends TreeCanvasMember = TreeCanvasMember>({
  members,
  readings,
  medicines,
  managerMemberId,
  selectedMemberId,
  onSelectMember,
  privacyMode = false,
}: FamilyTreeCanvasProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [connectors, setConnectors] = useState<ConnectorGeometry>({
    width: 0,
    height: 0,
    paths: [],
  });

  const resolvedManagerId = useMemo(() => {
    const flaggedManager = members.find((m) => isOverviewMember(m) && m.isManager);
    if (flaggedManager) return flaggedManager.id;
    if (managerMemberId && members.some((m) => m.id === managerMemberId)) {
      return managerMemberId;
    }
    const selfMember = members.find((m) => /\b(self|manager)\b/i.test(m.relation || ''));
    return selfMember?.id || members[0]?.id;
  }, [members, managerMemberId]);

  const activeTiers = useMemo(() => {
    const grouped: Record<TierKey, T[]> = {
      grandparents: [],
      parents: [],
      core: [],
      children: [],
    };

    members.forEach((m) => {
      const tier = classifyMemberTier(m, resolvedManagerId);
      grouped[tier].push(m);
    });

    const ordered: Array<{ key: TierKey; members: T[] }> = [];
    if (grouped.grandparents.length > 0) {
      ordered.push({ key: 'grandparents', members: sortPairTier(grouped.grandparents) });
    }
    if (grouped.parents.length > 0) {
      ordered.push({ key: 'parents', members: sortPairTier(grouped.parents) });
    }
    if (grouped.core.length > 0) {
      ordered.push({
        key: 'core',
        members: sortCoreTierCentered(grouped.core, resolvedManagerId),
      });
    }
    if (grouped.children.length > 0) {
      ordered.push({ key: 'children', members: grouped.children });
    }
    return ordered;
  }, [members, resolvedManagerId]);

  const recomputeConnectors = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    const width = container.scrollWidth;
    const height = container.scrollHeight;

    const rectsById: Record<string, NodeRect> = {};
    members.forEach((m) => {
      const el = nodeRefs.current[m.id];
      if (!el) return;
      const r = el.getBoundingClientRect();
      const left = r.left - cRect.left + container.scrollLeft;
      const top = r.top - cRect.top + container.scrollTop;
      const isSelfNode = isOverviewMember(m) && m.isSelf;
      const isManagerNode = isOverviewMember(m) ? m.isManager : m.id === resolvedManagerId;
      rectsById[m.id] = {
        id: m.id,
        left,
        right: left + r.width,
        top,
        bottom: top + r.height,
        centerX: left + r.width / 2,
        midY: top + r.height / 2,
        hasBottomBadge: isManagerNode || isSelfNode,
      };
    });

    const paths: string[] = [];
    const elbowRadius = 8;

    activeTiers.forEach((tier, tierIdx) => {
      const tierRects = tier.members
        .map((m) => rectsById[m.id])
        .filter((r): r is NodeRect => Boolean(r));

      if (tierRects.length === 0) return;

      // 1. Horizontal couple bridge when a generational tier has a centered pair (e.g. Dada & Dadi, Papa & Mummy)
      let stemOriginX = tierRects[Math.floor(tierRects.length / 2)].centerX;
      let stemOriginY =
        tierRects[Math.floor(tierRects.length / 2)].bottom +
        (tierRects[Math.floor(tierRects.length / 2)].hasBottomBadge ? 10 : 0);

      if (tierRects.length === 2 && (tier.key === 'grandparents' || tier.key === 'parents')) {
        const [leftNode, rightNode] = tierRects;
        const bridgeY = Number(((leftNode.midY + rightNode.midY) / 2).toFixed(1));
        paths.push(`M ${leftNode.right.toFixed(1)} ${bridgeY} L ${rightNode.left.toFixed(1)} ${bridgeY}`);
        stemOriginX = (leftNode.right + rightNode.left) / 2;
        stemOriginY = bridgeY;
      } else if (tier.key === 'core' && resolvedManagerId && rectsById[resolvedManagerId]) {
        const mgrRect = rectsById[resolvedManagerId];
        stemOriginX = mgrRect.centerX;
        stemOriginY = mgrRect.bottom + (mgrRect.hasBottomBadge ? 10 : 0);
      }

      // 2. Connect downward to the next tier via strict 90° orthogonal bus-bar with 8px rounded corners
      const nextTier = activeTiers[tierIdx + 1];
      if (!nextTier) return;

      const childRects = nextTier.members
        .map((m) => rectsById[m.id])
        .filter((r): r is NodeRect => Boolean(r));

      if (childRects.length === 0) return;

      const topMostChildY = Math.min(...childRects.map((c) => c.top));
      // Place horizontal bus-bar cleanly above child status pills (-top-3 = 12px above card top)
      const idealBusY = Math.min(topMostChildY - 26, (stemOriginY + topMostChildY) / 2);
      const busY = Math.max(stemOriginY + 12, idealBusY);

      if (childRects.length === 1) {
        const child = childRects[0];
        const dx = child.centerX - stemOriginX;
        if (Math.abs(dx) < 2) {
          paths.push(
            `M ${stemOriginX.toFixed(1)} ${stemOriginY.toFixed(1)} L ${child.centerX.toFixed(1)} ${child.top.toFixed(1)}`
          );
        } else {
          const dir = dx > 0 ? 1 : -1;
          const r = Math.min(elbowRadius, Math.abs(dx) / 2, Math.max(2, (busY - stemOriginY) / 2));
          paths.push(
            [
              `M ${stemOriginX.toFixed(1)} ${stemOriginY.toFixed(1)}`,
              `L ${stemOriginX.toFixed(1)} ${(busY - r).toFixed(1)}`,
              `Q ${stemOriginX.toFixed(1)} ${busY.toFixed(1)} ${(stemOriginX + dir * r).toFixed(1)} ${busY.toFixed(1)}`,
              `L ${(child.centerX - dir * r).toFixed(1)} ${busY.toFixed(1)}`,
              `Q ${child.centerX.toFixed(1)} ${busY.toFixed(1)} ${child.centerX.toFixed(1)} ${(busY + r).toFixed(1)}`,
              `L ${child.centerX.toFixed(1)} ${child.top.toFixed(1)}`,
            ].join(' ')
          );
        }
        return;
      }

      // Multi-child orthogonal bus-bar:
      // Single vertical stem dropping dead-center from origin down to busY
      paths.push(
        `M ${stemOriginX.toFixed(1)} ${stemOriginY.toFixed(1)} L ${stemOriginX.toFixed(1)} ${busY.toFixed(1)}`
      );

      // Horizontal crossbar + 8px rounded orthogonal drops into every child's top-center
      childRects.forEach((child) => {
        const dx = child.centerX - stemOriginX;
        const dropHeight = Math.max(8, child.top - busY);
        const r = Math.min(elbowRadius, Math.abs(dx) / 2, dropHeight / 2);

        if (Math.abs(dx) < 2) {
          // Dead-center child directly underneath vertical trunk
          paths.push(
            `M ${stemOriginX.toFixed(1)} ${busY.toFixed(1)} L ${child.centerX.toFixed(1)} ${child.top.toFixed(1)}`
          );
        } else {
          const dir = dx > 0 ? 1 : -1;
          paths.push(
            [
              `M ${stemOriginX.toFixed(1)} ${busY.toFixed(1)}`,
              `L ${(child.centerX - dir * r).toFixed(1)} ${busY.toFixed(1)}`,
              `Q ${child.centerX.toFixed(1)} ${busY.toFixed(1)} ${child.centerX.toFixed(1)} ${(busY + r).toFixed(1)}`,
              `L ${child.centerX.toFixed(1)} ${child.top.toFixed(1)}`,
            ].join(' ')
          );
        }
      });
    });

    setConnectors({ width, height, paths });
  }, [activeTiers, members, resolvedManagerId]);

  useLayoutEffect(() => {
    recomputeConnectors();
    const rafId = window.requestAnimationFrame(recomputeConnectors);
    return () => window.cancelAnimationFrame(rafId);
  }, [recomputeConnectors]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      recomputeConnectors();
    });
    ro.observe(container);

    const onResize = () => recomputeConnectors();
    window.addEventListener('resize', onResize);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [recomputeConnectors]);

  if (members.length === 0) {
    return (
      <div className="py-14 text-center">
        <p className="text-sm font-semibold text-[#64748B] dark:text-[#A1A1AA]">
          {privacyMode
            ? 'No family tree overview available yet.'
            : 'No family members added yet. Tap \u201c+ Add Relative\u201d above to start your Living Family Tree.'}
        </p>
      </div>
    );
  }

  return (
    <>
      {/* ========================================================
          MOBILE VIEW (< 1024px): ZERO-CLIP VERTICAL GENERATIONAL TREE
          ======================================================== */}
      <div className="lg:hidden w-full pt-1 pb-2">
        {activeTiers.map((tier, tierIdx) => (
          <div key={tier.key} className="w-full">
            {tierIdx > 0 && (
              <div
                className="w-[2px] h-5 bg-teal-300/80 dark:bg-teal-700/70 mx-auto my-1"
                aria-hidden="true"
              />
            )}

            <div className="flex justify-center mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border border-teal-200/70 dark:border-teal-800/60 px-2.5 py-0.5 rounded-full">
                {TIER_LABELS[tier.key]}
              </span>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              {tier.members.map((member) => {
                const isOverview = isOverviewMember(member);
                const isManagerNode = isOverview
                  ? member.isManager
                  : member.id === resolvedManagerId;
                const isSelfNode = isOverview ? member.isSelf : false;
                const isHighlighted = isSelfNode || (!privacyMode && isManagerNode);
                const isSelected = selectedMemberId === member.id;
                const summary = computeMemberMobileVitalSummary(
                  member,
                  readings,
                  medicines,
                  privacyMode
                );

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onSelectMember(member)}
                    aria-pressed={isSelected}
                    className={`w-[calc(50%-0.35rem)] max-w-[170px] p-3 rounded-2xl border text-center flex flex-col items-center cursor-pointer active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] ${
                      isSelected
                        ? 'border-[#14B8A6] ring-2 ring-teal-500/25 bg-teal-50/40 dark:bg-teal-950/30'
                        : isHighlighted
                          ? 'border-[#14B8A6] ring-1 ring-teal-500/20 bg-teal-50/30 dark:bg-teal-950/20'
                          : 'border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#111]'
                    }`}
                  >
                    {/* Avatar + Integrated 12px Status Dot */}
                    <div className="relative shrink-0">
                      <MemberAvatar
                        member={member}
                        size="md"
                        isSelected={isSelected}
                        animated={true}
                        className="!w-11 !h-11"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#111] ${summary.dotClass}`}
                        aria-hidden="true"
                      />
                    </div>

                    {/* Full Name & Relation */}
                    <p className="text-[13px] font-bold text-[#0E1B2C] dark:text-white leading-tight mt-2 line-clamp-1 w-full">
                      {member.name}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 leading-tight mt-0.5 line-clamp-1 w-full">
                      {member.relation || 'Family Member'}
                    </p>

                    {/* Calm 1-Line Health Status */}
                    <p
                      className={`mt-2 text-[10px] font-semibold leading-tight line-clamp-1 w-full tabular-nums ${summary.subtitleClass}`}
                    >
                      {summary.subtitle}
                    </p>

                    {/* Subtle Role Micro-Pill */}
                    {isManagerNode ? (
                      <span className="bg-[#FF6B2B] text-white text-[9px] font-bold px-2 py-0.5 rounded-full mt-1.5 leading-tight">
                        Manager
                      </span>
                    ) : isSelfNode ? (
                      <span className="bg-[#0D9488] text-white text-[9px] font-bold px-2 py-0.5 rounded-full mt-1.5 leading-tight">
                        You
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ========================================================
          DESKTOP VIEW (>= 1024px): UNTOUCHED HORIZONTAL SVG TREE
          ======================================================== */}
      <div className="hidden lg:block w-full overflow-x-auto pb-2 scrollbar-none">
        <div
          ref={containerRef}
          className="relative min-w-fit mx-auto px-4 sm:px-8 pt-6 pb-8 flex flex-col items-center gap-14 sm:gap-16"
        >
          {/* Crisp 90° Orthogonal Medical Teal SVG Connector Layer */}
          <svg
            width={connectors.width || '100%'}
            height={connectors.height || '100%'}
            className="absolute inset-0 pointer-events-none z-0 overflow-visible"
            aria-hidden="true"
          >
            {connectors.paths.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke="#14B8A6"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="opacity-85 dark:opacity-90"
              />
            ))}
          </svg>

          {/* Generational Rows — Strictly Centered Along 50% Vertical Axis */}
          {activeTiers.map((tier) => (
            <div
              key={tier.key}
              className="relative z-10 flex justify-center items-start gap-5 sm:gap-8"
            >
              {tier.members.map((member) => {
                const isOverview = isOverviewMember(member);
                const isManagerNode = isOverview
                  ? member.isManager
                  : member.id === resolvedManagerId;
                const isSelfNode = isOverview ? member.isSelf : false;
                const isSelected = selectedMemberId === member.id;

                const cloud = privacyMode
                  ? isOverview
                    ? isSelfNode && (readings.some((r) => r.memberId === member.id) || medicines.some((m) => m.memberId === member.id))
                      ? computeMemberStatusCloud(member as unknown as Member, readings, medicines)
                      : computeOverviewStatusCloud(member.overviewStatus)
                    : computeMemberStatusCloud(member as Member, readings, medicines)
                  : computeMemberStatusCloud(member as Member, readings, medicines);

                return (
                  <div key={member.id} className="relative flex flex-col items-center">
                    {/* Tidy Top-Center Docked Status Cloud */}
                    <div
                      className={`absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap shadow-2xs flex items-center gap-1 pointer-events-none ${STATUS_CLOUD_STYLES[cloud.tone]}`}
                    >
                      <span className="status-emoji-live leading-none" aria-hidden="true">
                        {cloud.emoji}
                      </span>
                      <span className="tabular-nums">{cloud.label}</span>
                    </div>

                    {/* Uniform-Width Symmetrical Member Node Card */}
                    <button
                      ref={(el) => {
                        nodeRefs.current[member.id] = el;
                      }}
                      type="button"
                      onClick={() => onSelectMember(member)}
                      aria-pressed={isSelected}
                      className={`group relative z-10 w-[184px] sm:w-[220px] min-h-[78px] px-3.5 py-3 rounded-2xl text-left flex items-center gap-3 cursor-pointer transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] ${
                        isSelected
                          ? 'bg-[#F0FDFA] dark:bg-[#0B1C1B] border-2 border-[#14B8A6] ring-4 ring-[#14B8A6]/15 shadow-md -translate-y-0.5'
                          : isSelfNode || (!privacyMode && isManagerNode)
                            ? 'bg-white dark:bg-[#0F0F0F] border-2 border-[#14B8A6]/80 dark:border-[#14B8A6]/80 shadow-sm hover:-translate-y-0.5 hover:border-[#0D9488] hover:shadow-md'
                            : 'bg-white dark:bg-[#0F0F0F] border border-slate-900/[0.09] dark:border-[#1F1F1F] shadow-2xs hover:-translate-y-0.5 hover:border-[#14B8A6] dark:hover:border-[#14B8A6] hover:shadow-md'
                      }`}
                    >
                      <MemberAvatar
                        member={member}
                        size="md"
                        isSelected={isSelected}
                        animated={true}
                      />

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#0E1B2C] dark:text-[#F8FAFC] truncate leading-snug">
                          {member.name}
                        </p>
                        <p className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA] truncate leading-snug mt-0.5">
                          {member.relation || 'Family Member'}
                        </p>
                      </div>

                      {isSelected ? (
                        <span
                          className="w-5 h-5 rounded-full bg-[#14B8A6]/15 flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
                        </span>
                      ) : (
                        <ChevronRight
                          className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0D9488] dark:group-hover:text-[#14B8A6] group-hover:translate-x-0.5 transition-all shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {/* Compact Role / Self Pills Docked Below Node */}
                    {(isManagerNode || isSelfNode) && (
                      <div className="relative z-20 -mt-2.5 flex items-center gap-1 pointer-events-none">
                        {isSelfNode && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#0D9488] text-white text-[10px] font-bold tracking-wide shadow-xs">
                            You
                          </span>
                        )}
                        {isManagerNode && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FF6B2B] text-white text-[10px] font-bold tracking-wide shadow-xs">
                            Manager
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
