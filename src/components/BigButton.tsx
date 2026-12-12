import React from 'react';

interface BigButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'coral' | 'secondary' | 'danger' | 'ghost';
  icon?: React.ReactNode;
  children: React.ReactNode;
  subtitle?: string;
  loading?: boolean;
}

export const BigButton: React.FC<BigButtonProps> = ({
  variant = 'primary',
  icon,
  children,
  subtitle,
  loading = false,
  className = '',
  disabled,
  ...props
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case 'coral':
        return 'bg-[#FF6B2B] hover:bg-[#EA580C] text-white shadow-sm shadow-[#FF6B2B]/25 border-none';
      case 'secondary':
        return 'bg-white dark:bg-[#0D0D0D] hover:bg-[#F8FAFC] dark:hover:bg-[#242426] text-[#0D9488] dark:text-[#2DD4BF] border border-[#0D9488]/35 shadow-xs';
      case 'danger':
        return 'bg-[#EF4444] hover:bg-[#DC2626] text-white shadow-sm shadow-[#EF4444]/25 border-none';
      case 'ghost':
        return 'bg-transparent text-[#0D9488] dark:text-[#2DD4BF] hover:bg-[#E6F7F5] dark:hover:bg-[#0D9488]/15 border-none shadow-none';
      case 'primary':
      default:
        return 'bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-sm shadow-[#0D9488]/25 border-none';
    }
  };

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`w-full min-h-[58px] py-3.5 px-6 rounded-[18px] flex items-center justify-center gap-3 text-center font-bold text-base sm:text-lg transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] ${getVariantStyles()} ${className}`}
    >
      {loading ? (
        <span className="inline-block w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="flex flex-col items-center">
            <span>{children}</span>
            {subtitle && <span className="text-xs font-normal opacity-90 -mt-0.5">{subtitle}</span>}
          </div>
        </>
      )}
    </button>
  );
};
