'use client';

import { useState } from 'react';

const DEFAULT_BANNER = '/warzth_banner.jpg';

export default function SafeImage({
  src,
  alt,
  className,
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [current, setCurrent] = useState(src || DEFAULT_BANNER);
  const [failed, setFailed] = useState(false);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={failed ? DEFAULT_BANNER : current}
      alt={alt}
      className={className}
      onError={() => {
        if (!failed) {
          setFailed(true);
          setCurrent(DEFAULT_BANNER);
        }
      }}
    />
  );
}
