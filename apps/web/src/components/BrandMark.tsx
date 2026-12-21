'use client';

import React, { useState } from 'react';

interface BrandMarkProps {
  size?: number;
  borderRadius?: number;
}

export function BrandMark({ size = 32, borderRadius = 9 }: BrandMarkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span
      className="brand-mark"
      style={{
        width: size,
        height: size,
        borderRadius,
        fontSize: Math.round(size * 0.56),
        background: imgFailed ? 'var(--accent-coral)' : '#e4ebd2',
      }}
    >
      {imgFailed ? (
        'N'
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/noteify-icon.png"
          alt="Noteify"
          width={size}
          height={size}
          className="brand-mark-img"
          onError={() => setImgFailed(true)}
        />
      )}
    </span>
  );
}
