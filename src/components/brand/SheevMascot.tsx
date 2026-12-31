import React from 'react';

interface MascotProps {
  className?: string;
}

/**
 * Maskot Ular Weling SHEEV menggunakan aset logo resmi yang diunggah pemilik project.
 */
export const SheevMascot: React.FC<MascotProps> = ({ className = 'w-28 h-28' }) => {
  return (
    <img
      src="/logo-sheev.jpg"
      alt="Maskot Ular Weling SHEEV"
      className={`${className} rounded-3xl object-cover shadow-md select-none`}
    />
  );
};

/**
 * Ikon aplikasi ringkas untuk sidebar, header, dan ukuran kecil
 */
export const SheevIcon: React.FC<MascotProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <img
      src="/logo-sheev.jpg"
      alt="Ikon SHEEV"
      className={`${className} rounded-2xl object-cover shadow-xs select-none`}
    />
  );
};

interface LogoProps {
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Logo Utama SHEEV (Ikon + Wordmark + Tagline opsional)
 */
export const SheevLogo: React.FC<LogoProps> = ({ showTagline = false, size = 'md' }) => {
  const iconSize = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  const titleSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <SheevIcon
        className={`${iconSize} shrink-0 transition-transform duration-300 hover:scale-105`}
      />
      <div className="flex flex-col">
        <span
          className={`${titleSize} font-extrabold tracking-tight text-[#15370D] dark:text-[#FFF2B4] leading-none`}
        >
          SHEEV
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-[#728E6D] dark:text-[#E5CD82] mt-1">
            Your Data, Your Format.
          </span>
        )}
      </div>
    </div>
  );
};
