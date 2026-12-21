import React from 'react';
import { BRAND_LOGO_URL } from '../lib/defaults';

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
  const customLogo = logoDataUrl && logoDataUrl.startsWith('data:image/') ? logoDataUrl : null;
  const taglineClass = variant === 'light' ? 'text-[#A7A7A7]' : 'text-[#5C5C5C]';

  // Custom logo uploaded from Admin Dashboard
  if (customLogo) {
    const iconHeight = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-12' : 'h-9';
    return (
      <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <img
          src={customLogo}
          alt="RE:FORM Men's Skincare"
          className={`${iconHeight} w-auto object-contain ${
            variant === 'light' ? 'mix-blend-screen' : ''
          }`}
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

  // Official uploaded RE:FORM wordmark + "MEN'S SKINCARE" lockup
  const boxClass =
    size === 'sm'
      ? 'h-8 w-[108px] sm:h-9 sm:w-[120px]'
      : size === 'lg'
        ? 'h-16 w-[216px] sm:h-20 sm:w-[264px]'
        : 'h-11 w-[148px] sm:h-12 sm:w-[162px]';

  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden select-none shrink-0 ${boxClass} ${className}`}
    >
      <img
        src={BRAND_LOGO_URL}
        alt="RE:FORM Men's Skincare"
        className={`w-full h-auto max-w-none scale-[1.34] ${
          variant === 'light'
            ? 'mix-blend-screen brightness-110 contrast-125'
            : 'invert mix-blend-multiply contrast-125'
        }`}
      />
    </span>
  );
};
