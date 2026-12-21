import React, { useState } from 'react';
import { Package } from 'lucide-react';

interface BrandImageProps {
  src: string;
  alt: string;
  className?: string;
  tone?: 'dark' | 'light';
  loading?: 'eager' | 'lazy';
}

export const BrandImage: React.FC<BrandImageProps> = ({
  src,
  alt,
  className = '',
  tone = 'light',
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 ${
          tone === 'dark'
            ? 'bg-gradient-to-br from-[#191919] to-[#262626] text-[#A7A7A7]'
            : 'bg-gradient-to-br from-[#EFEFEC] to-[#E5E5E0] text-[#5C5C5C]'
        } ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 stroke-[1.25]" aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide text-center px-4">RE:FORM</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
