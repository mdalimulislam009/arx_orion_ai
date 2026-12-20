import {memo, useState} from 'react';
import {deriveColor} from '../lib/wingoEngine';
import type {DrawColor} from '../types/wingo';

export const BALL_IMGS: Record<number, string> = {
  0: 'https://i.postimg.cc/vZsq9nGm/num0-4-10.png',
  1: 'https://i.postimg.cc/mDt8RNyD/num0-4-6.png',
  2: 'https://i.postimg.cc/ryRQPjmw/num0-4-9.png',
  3: 'https://i.postimg.cc/HLP9S81T/num0-4-1.png',
  4: 'https://i.postimg.cc/K80Pz3zL/num0-4-2.png',
  5: 'https://i.postimg.cc/jj9y6Vyd/num0-4-11.png',
  6: 'https://i.postimg.cc/gjyRPnQV/num0-4-12.png',
  7: 'https://i.postimg.cc/NfYmkk2T/num0-4-4.png',
  8: 'https://i.postimg.cc/vHz9qxWb/num0-4-5.png',
  9: 'https://i.postimg.cc/wBtmjWnY/num0-4-7.png',
};

interface NumberOrbProps {
  digit: number;
  color?: DrawColor;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  title?: string;
}

const SIZE_CLASSES: Record<NonNullable<NumberOrbProps['size']>, string> = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-2xl',
  xl: 'h-16 w-16 sm:h-[72px] sm:w-[72px] text-3xl',
};

function getOrbColorClass(color: DrawColor): string {
  switch (color) {
    case 'green-violet':
      return 'orb-green-violet';
    case 'red-violet':
      return 'orb-red-violet';
    case 'green':
      return 'orb-green';
    case 'red':
      return 'orb-red';
  }
}

export const NumberOrb = memo(function NumberOrb({digit, color, size = 'md', title}: NumberOrbProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safeDigit = Math.min(9, Math.max(0, Math.round(digit)));
  const imgSrc = BALL_IMGS[safeDigit];
  const resolvedColor = color ?? deriveColor(safeDigit).color;

  if (imgSrc && failedSrc !== imgSrc) {
    return (
      <span
        title={title ?? `Number ${safeDigit}`}
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${SIZE_CLASSES[size]}`}>
        <img
          src={imgSrc}
          alt={`Number ${safeDigit}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(imgSrc)}
          className="h-full w-full object-contain rounded-full"
        />
      </span>
    );
  }

  return (
    <span
      title={title ?? `Number ${safeDigit}`}
      className={`orb-3d ${getOrbColorClass(resolvedColor)} ${SIZE_CLASSES[size]} shrink-0 tabular-nums`}>
      <span className="relative z-10">{safeDigit}</span>
    </span>
  );
});
