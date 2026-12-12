import React from 'react';

interface NamasteGuruIconProps {
  className?: string;
}

/**
 * Transparent Medical Teal Namaste Guru icon mark for pehleAI.
 */
export const NamasteGuruIcon: React.FC<NamasteGuruIconProps> = ({
  className = 'w-6 h-6 shrink-0 object-contain select-none dark:brightness-125',
}) => (
  <img
    src="/images/pehleai-icon.png"
    alt="pehleAI"
    width={24}
    height={24}
    className={className}
  />
);
