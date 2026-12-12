import {
  Activity,
  Home,
  LayoutGrid,
  Plus,
  Users,
} from 'lucide-react';
import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext';

interface BottomTabsProps {
  onOpenAddSheet?: () => void;
}

export const BottomTabs: React.FC<BottomTabsProps> = ({ onOpenAddSheet }) => {
  const { language } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  const isHomeActive = location.pathname === '/';
  const isFamilyActive = location.pathname === '/family' || location.pathname === '/me';
  const isVitalsActive = location.pathname === '/track' || location.pathname === '/history';
  const isMoreActive =
    location.pathname === '/more' ||
    location.pathname === '/reports' ||
    location.pathname === '/medicines' ||
    location.pathname === '/food-guide' ||
    location.pathname === '/consult' ||
    location.pathname === '/insights' ||
    location.pathname === '/settings' ||
    location.pathname === '/pehle-ai' ||
    location.pathname.startsWith('/member/');

  const handleAddClick = () => {
    if (onOpenAddSheet) {
      onOpenAddSheet();
    } else {
      navigate('/add-reading');
    }
  };

  const tabClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-1 h-full pt-1.5 pb-1 transition-colors cursor-pointer select-none active:scale-95 ${
      active
        ? 'text-[#0D9488] dark:text-teal-400 font-semibold'
        : 'text-slate-500 dark:text-neutral-400 hover:text-[#0E1B2C] dark:hover:text-white font-medium'
    }`;

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 dark:bg-black/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-neutral-800 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.65)] pb-[env(safe-area-inset-bottom)]"
      aria-label="Primary mobile navigation"
    >
      <div className="w-full max-w-lg mx-auto grid grid-cols-5 items-end h-[64px] px-1">
        {/* Slot 1: Summary */}
        <NavLink to="/" end className={tabClass(isHomeActive)}>
          <Home className="w-[22px] h-[22px]" strokeWidth={isHomeActive ? 2.3 : 1.85} />
          <span className="text-[11px] font-heading leading-none whitespace-nowrap">
            {language === 'hi' ? 'सारांश' : 'Summary'}
          </span>
        </NavLink>

        {/* Slot 2: Family */}
        <NavLink to="/family" className={tabClass(isFamilyActive)}>
          <Users className="w-[22px] h-[22px]" strokeWidth={isFamilyActive ? 2.3 : 1.85} />
          <span className="text-[11px] font-heading leading-none whitespace-nowrap">
            {language === 'hi' ? 'परिवार' : 'Family'}
          </span>
        </NavLink>

        {/* Slot 3 (Center): Elevated Vibrant Orange "+" Log Vitals FAB */}
        <div className="flex flex-col items-center justify-end h-full pb-2.5">
          <button
            type="button"
            onClick={handleAddClick}
            className="w-14 h-14 -mt-5 mx-auto rounded-full bg-[#FF6B2B] hover:bg-[#ea580c] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(255,107,43,0.38)] ring-4 ring-white dark:ring-black active:scale-95 transition-transform cursor-pointer"
            aria-label={language === 'hi' ? 'नया माप जोड़ें' : 'Log Vitals'}
          >
            <Plus className="w-7 h-7 text-white" strokeWidth={2.75} />
          </button>
        </div>

        {/* Slot 4: Vitals */}
        <NavLink to="/track" className={tabClass(isVitalsActive)}>
          <Activity className="w-[22px] h-[22px]" strokeWidth={isVitalsActive ? 2.3 : 1.85} />
          <span className="text-[11px] font-heading leading-none whitespace-nowrap">
            {language === 'hi' ? 'माप' : 'Vitals'}
          </span>
        </NavLink>

        {/* Slot 5: More */}
        <NavLink to="/more" className={tabClass(isMoreActive)}>
          <LayoutGrid className="w-[22px] h-[22px]" strokeWidth={isMoreActive ? 2.3 : 1.85} />
          <span className="text-[11px] font-heading leading-none whitespace-nowrap">
            {language === 'hi' ? 'और' : 'More'}
          </span>
        </NavLink>
      </div>
    </nav>
  );
};
