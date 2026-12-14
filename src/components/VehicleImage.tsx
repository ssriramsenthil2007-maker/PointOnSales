import { useEffect, useState } from 'react';
import type { VehicleType } from '../types.ts';

interface VehicleImageProps {
  src?: string;
  alt: string;
  type?: VehicleType;
  className?: string;
}

export function VehicleImage({
  src,
  alt,
  type = '4w',
  className = 'w-full h-48 object-cover',
}: VehicleImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-light-surface-container flex flex-col items-center justify-center gap-gutter-xs text-light-on-surface-variant`}
        role="img"
        aria-label={alt}
      >
        <span className="material-symbols-outlined text-headline-lg text-light-primary" aria-hidden="true">
          {type === '2w' ? 'two_wheeler' : 'directions_car'}
        </span>
        <span className="font-label text-label-sm">Photo Unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
