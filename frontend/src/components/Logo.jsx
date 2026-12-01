import React from 'react';

// Logo propio de CoffeClick: una taza cuyo vapor dibuja un grano de café.
export default function Logo({ size = 40, fondo = 'var(--accent-caramel-gold)', tinta = 'var(--coffee-espresso)' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="CoffeClick">
      <rect width="48" height="48" rx="14" fill={fondo} />
      {/* grano de café formado por el vapor */}
      <ellipse cx="24" cy="14" rx="6" ry="8.5" transform="rotate(28 24 14)" fill="none" stroke={tinta} strokeWidth="2.4" />
      <path d="M21.2 8.6c3.2 2.4 2.4 8.4 5.6 10.8" fill="none" stroke={tinta} strokeWidth="2" strokeLinecap="round" />
      {/* taza */}
      <path d="M11 25h22v4.5a9.5 9.5 0 0 1-9.5 9.5h-3A9.5 9.5 0 0 1 11 29.5z" fill={tinta} />
      <path d="M33 27.5h1.8a3.7 3.7 0 0 1 0 7.4H32.5" fill="none" stroke={tinta} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10 41.5h26" stroke={tinta} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
