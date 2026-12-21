import React from 'react';

interface ReformLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  logoDataUrl?: string;
  showTagline?: boolean;
  className?: string;
}

export const ReformLogo: React.FC<ReformLogoProps> = ({
  variant = 'dark',
  size = 'md',
  logoDataUrl,
  showTagline = false,
  className = '',
}) => {
  const colorClass = variant === 'light' ? 'text-white' : 'text-[#111111]';
  const taglineClass = variant === 'light' ? 'text-[#A7A7A7]' : 'text-[#5C5C5C]';
  const accentColor = variant === 'light' ? '#A7A7A7' : '#5C5C5C';

  const fontSize =
    size === 'sm' ? 'text-lg tracking-[0.14em]' : size === 'lg' ? 'text-3xl tracking-[0.16em]' : 'text-xl tracking-[0.16em]';
  const iconHeight = size === 'sm' ? 'h-5' : size === 'lg' ? 'h-8' : 'h-6';

  if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
    return (
      <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <img
          src={logoDataUrl}
          alt="RE:FORM"
          className={`${iconHeight} w-auto object-contain`}
          referrerPolicy="no-referrer"
        />
        {showTagline && (
          <span className={`text-[11px] font-medium tracking-[0.22em] whitespace-nowrap ${taglineClass}`}>
            MEN&apos;S SKINCARE
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-col leading-none select-none ${className}`}>
      <span
        className={`inline-flex items-center font-bold font-display whitespace-nowrap ${fontSize} ${colorClass}`}
      >
        <span>RE</span>
        <span
          className="inline-flex flex-col justify-center gap-[3px] mx-[2px]"
          aria-hidden="true"
        >
          <span
            className="block w-[3px] h-[3px] rounded-[0.5px]"
            style={{ backgroundColor: accentColor }}
          />
          <span
            className="block w-[3px] h-[3px] rounded-[0.5px]"
            style={{ backgroundColor: accentColor }}
          />
        </span>
        <span>FORM</span>
      </span>
      {showTagline && (
        <span
          className={`mt-1 text-[10px] font-medium tracking-[0.28em] whitespace-nowrap ${taglineClass}`}
        >
          MEN&apos;S SKINCARE
        </span>
      )}
    </span>
  );
};
