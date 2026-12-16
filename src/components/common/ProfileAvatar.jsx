import React, { useEffect, useState } from 'react';

/**
 * Displays a profile image when a valid URL loads cleanly, or falls back
 * to a clean gradient badge showing the user's uppercase first initial.
 */
export default function ProfileAvatar({
  src,
  name,
  sizeClass = 'w-9 h-9',
  roundedClass = 'rounded-full',
  textClass = 'text-sm font-semibold',
  className = ''
}) {
  const [imgError, setImgError] = useState(false);
  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  useEffect(() => {
    setImgError(false);
  }, [cleanSrc]);

  const initial = (String(name || 'R').trim().charAt(0) || 'R').toUpperCase();

  if (cleanSrc && !imgError) {
    return (
      <img
        src={cleanSrc}
        alt={name || 'Profile'}
        onError={() => setImgError(true)}
        className={`${sizeClass} ${roundedClass} object-cover ${className}`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name || 'Profile'}
      className={`${sizeClass} ${roundedClass} ${textClass} bg-gradient-to-br from-blue-600 to-sky-500 text-white inline-flex items-center justify-center select-none shrink-0 ${className}`}
    >
      {initial}
    </span>
  );
}
