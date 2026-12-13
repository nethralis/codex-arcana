"use client";

import { useEffect, useRef, useState } from "react";
import { resolveSafeMediaUrl } from "@/lib/media/safe-media-url";

interface SafePortraitImageProps {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  style?: React.CSSProperties;
  fallbackStyle?: React.CSSProperties;
  draggable?: boolean;
  /** Rendered whenever primary & fallback image URLs fail to load or are empty. */
  fallback: React.ReactNode;
}

/**
 * Resilient portrait/token `<img>` component with 2-tier URL fallback + React fallback.
 * Guarantees that broken image icons NEVER appear anywhere in Character Sheet, Party,
 * Bestiary, Handouts, or Battle Map.
 */
export function SafePortraitImage({
  src,
  fallbackSrc,
  alt,
  className,
  fallbackClassName,
  style,
  fallbackStyle,
  draggable = false,
  fallback,
}: SafePortraitImageProps) {
  const primaryUrl = resolveSafeMediaUrl(src);
  const secondaryUrl = resolveSafeMediaUrl(fallbackSrc);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Track which URLs have already failed so changing props automatically recovers without setState-in-effect loops
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});

  const usePrimary = Boolean(primaryUrl && !failedUrls[primaryUrl]);
  const useSecondary = Boolean(
    !usePrimary && secondaryUrl && !failedUrls[secondaryUrl],
  );
  const activeUrl = usePrimary ? primaryUrl : useSecondary ? secondaryUrl : null;
  const activeClassName = usePrimary
    ? className
    : fallbackClassName ?? className;
  const activeStyle = usePrimary ? style : fallbackStyle ?? style;

  // Catch already-errored images from SSR / browser cache before React attached onError
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !activeUrl) return;
    if (img.complete && img.naturalWidth === 0) {
      setFailedUrls((prev) =>
        prev[activeUrl] ? prev : { ...prev, [activeUrl]: true },
      );
    }
  }, [activeUrl]);

  if (!activeUrl) {
    return <>{fallback}</>;
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      ref={imgRef}
      src={activeUrl}
      alt={alt}
      draggable={draggable}
      className={activeClassName}
      style={activeStyle}
      onError={() => {
        setFailedUrls((prev) =>
          prev[activeUrl] ? prev : { ...prev, [activeUrl]: true },
        );
      }}
    />
  );
}
