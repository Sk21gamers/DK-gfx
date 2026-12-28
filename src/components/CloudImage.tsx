import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { getCachedMediaUrl, isMediaRef, resolveMediaUrl } from '../lib/media';

type CloudImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string;
  onError?: () => void;
};

export default function CloudImage({ src = '', onError, className, alt = '', ...rest }: CloudImageProps) {
  const mediaMode = isMediaRef(src);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (!src) return null;
    return mediaMode ? getCachedMediaUrl(src) : src;
  });
  const [loading, setLoading] = useState<boolean>(() => mediaMode && !getCachedMediaUrl(src));
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let active = true;
    if (!src) {
      setResolvedSrc(null);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    if (!isMediaRef(src)) {
      setResolvedSrc(src);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    const cached = getCachedMediaUrl(src);
    if (cached) {
      setResolvedSrc(cached);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    resolveMediaUrl(src).then((dataUrl) => {
      if (!active) return;
      if (dataUrl) {
        setResolvedSrc(dataUrl);
      } else {
        setResolvedSrc(null);
        onErrorRef.current?.();
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [src]);

  if (loading || !resolvedSrc) {
    return (
      <div
        aria-label={alt || undefined}
        className={`${className || ''} animate-pulse bg-neutral-200/70`}
      />
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={onError}
      {...rest}
    />
  );
}
