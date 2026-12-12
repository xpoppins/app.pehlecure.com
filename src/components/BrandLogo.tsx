import React from 'react';

interface BrandLogoProps {
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'horizontal' | 'stacked';
  showWordmark?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  subtitle,
  size = 'md',
  variant = 'horizontal',
  showWordmark = true,
  className = '',
}) => {
  if (variant === 'stacked') {
    const stackedHeight =
      size === 'lg' ? 'h-24 sm:h-28' : size === 'sm' ? 'h-14' : 'h-20 sm:h-22';

    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <img
          src="/brand/full-light.png"
          alt="pehleCURE"
          referrerPolicy="no-referrer"
          className={`${stackedHeight} w-auto object-contain block dark:hidden`}
        />
        <img
          src="/brand/full-dark.png"
          alt="pehleCURE"
          referrerPolicy="no-referrer"
          className={`${stackedHeight} w-auto object-contain hidden dark:block`}
        />
        {subtitle && (
          <p className="text-xs font-semibold text-[#64748B] dark:text-[#A1A1AA] mt-2 text-center">
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  const iconSize =
    size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const wordmarkSize =
    size === 'lg' ? 'text-2xl sm:text-3xl' : size === 'sm' ? 'text-[17px]' : 'text-[20px]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div className={`${iconSize} shrink-0 flex items-center justify-center`}>
        <img
          src="/brand/mark-light.png"
          alt="pehleCURE logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain block dark:hidden"
        />
        <img
          src="/brand/mark-dark.png"
          alt="pehleCURE logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain hidden dark:block"
        />
      </div>

      {showWordmark && (
        <div className="leading-none text-left min-w-0">
          <div className={`${wordmarkSize} font-heading font-extrabold tracking-[-0.03em] flex items-baseline`}>
            <span className="text-[#09131C] dark:text-white">pehle</span>
            <span className="text-[#10B09B] dark:text-[#14B8A6]">CURE</span>
          </div>
          {subtitle && (
            <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1A1AA] truncate mt-1">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
