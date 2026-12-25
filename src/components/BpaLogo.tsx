import React from 'react';

interface BpaLogoProps {
  size?: number;
  className?: string;
}

/** Custom geometric vector mark for BANGTO PRO AUDIO / BPA */
export const BpaLogoMark: React.FC<BpaLogoProps> = ({ size = 28, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="BPA Logo"
    >
      <defs>
        <linearGradient id="bpaGoldGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6CFA0" />
          <stop offset="55%" stopColor="#C8A96A" />
          <stop offset="100%" stopColor="#8E6F3A" />
        </linearGradient>
        <linearGradient id="bpaPlateGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#23232B" />
          <stop offset="100%" stopColor="#0E0E12" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="37" height="37" rx="8" fill="url(#bpaPlateGrad)" stroke="url(#bpaGoldGrad)" strokeWidth="1.4" />
      {/* Precision audio waveform bars shaped into an emblem */}
      <rect x="9" y="17" width="2.6" height="6" rx="1.3" fill="#C8A96A" opacity="0.7" />
      <rect x="13.5" y="11" width="2.6" height="18" rx="1.3" fill="url(#bpaGoldGrad)" />
      <rect x="18.7" y="7.5" width="2.6" height="25" rx="1.3" fill="#E6CFA0" />
      <rect x="23.9" y="13" width="2.6" height="14" rx="1.3" fill="#388BFF" />
      <rect x="28.4" y="16.5" width="2.6" height="7" rx="1.3" fill="#388BFF" opacity="0.75" />
    </svg>
  );
};

interface SplashScreenProps {
  onDismiss: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDismiss }) => {
  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070709] cursor-pointer select-none transition-opacity duration-300"
    >
      <div className="relative flex flex-col items-center text-center px-6">
        <div className="mb-6 flex items-center justify-center">
          <BpaLogoMark size={76} className="drop-shadow-[0_12px_40px_rgba(200,169,106,0.22)]" />
        </div>
        <h1 className="font-[Plus_Jakarta_Sans] text-3xl md:text-4xl font-bold tracking-tight text-white">
          BPA Professional DAW Studio
        </h1>
        <p className="mt-2 text-xs font-medium tracking-[0.22em] text-[#C8A96A] uppercase">
          Signature Ultimate Edition
        </p>
        <p className="mt-3 text-sm text-zinc-400">
          The Next Generation Professional Audio Workstation · BANGTO PRO AUDIO
        </p>
        <div className="mt-8 w-64 h-[2px] bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#C8A96A] via-[#E6CFA0] to-[#388BFF]"
            style={{
              width: '100%',
              animation: 'bpaLoad 1.1s cubic-bezier(0.16, 1, 0.3, 1) forwards',
              transformOrigin: 'left center',
            }}
          />
        </div>
        <style>{`@keyframes bpaLoad { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-7 px-5 py-2 text-xs font-medium text-zinc-200 border border-white/15 rounded-md hover:border-[#C8A96A] hover:text-white transition-colors"
        >
          Enter Studio
        </button>
      </div>
    </div>
  );
};
