import React, { useId } from 'react';

const PULSE_PATH = 'M24 41H30L32.5 36.5L36 46L39.5 29L43 43L45.5 41H54';

/** Exact 4-bar + top-right chevron emblem fused with a crisp masked heartbeat pulse. */
export function BrandMark({ className = 'h-8 w-8', pulseClassName = '' }) {
  const maskId = useId();
  return (
    <svg viewBox="8 10 48 44" fill="none" className={className} aria-hidden="true">
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="64" height="64" fill="white" />
          <path
            d={PULSE_PATH}
            stroke="black"
            strokeWidth="4.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>

      <g mask={`url(#${maskId})`}>
        {/* Top-right triangle arrowhead */}
        <path d="M28 12H50V34L28 12Z" fill="currentColor" />
        {/* 4 parallel 45-degree diagonal bars */}
        <path d="M10 27L24 13L28 17L10 35V27Z" fill="currentColor" />
        <path d="M10 40L30.5 19.5L35 24L10 49V40Z" fill="currentColor" />
        <path d="M12 52L37.5 26.5L42 31L21 52H12Z" fill="currentColor" />
        <path d="M26 52L44.5 33.5L49 38L35 52H26Z" fill="currentColor" />
      </g>

      <path
        d={PULSE_PATH}
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={pulseClassName}
      />
    </svg>
  );
}

const SIZE_CLASSES = {
  sm: {
    gap: 'gap-2',
    mark: 'h-7 w-8',
    text: 'text-[13px] leading-[1.02]',
  },
  md: {
    gap: 'gap-2.5',
    mark: 'h-9 w-11',
    text: 'text-[16px] leading-[1.02]',
  },
  lg: {
    gap: 'gap-3',
    mark: 'h-11 w-13',
    text: 'text-[20px] leading-[1.02]',
  },
};

/** Side-by-side emblem + pulse fused with two-line stacked brand wordmark. */
export default function BrandLogo({ size = 'sm', inverted = false, forceLight = false, className = '' }) {
  const s = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  return (
    <div className={`inline-flex items-center ${s.gap} select-none ${className}`}>
      <BrandMark
        className={`${s.mark} shrink-0 ${
          inverted ? 'text-[#f2556d]' : forceLight ? 'text-[#931d34]' : 'text-[#931d34] dark:text-[#f2556d]'
        }`}
        pulseClassName={inverted ? 'text-white' : forceLight ? 'text-[#2e4391]' : 'text-[#2e4391] dark:text-white'}
      />
      <div
        className={`font-display font-extrabold tracking-tight flex flex-col ${s.text} ${
          inverted ? 'text-white' : forceLight ? 'text-[#2e4391]' : 'text-[#2e4391] dark:text-white'
        }`}
      >
        <span>FE</span>
        <span>TeamPulse</span>
      </div>
    </div>
  );
}
