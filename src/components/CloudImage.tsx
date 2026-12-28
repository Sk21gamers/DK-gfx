import type { ImgHTMLAttributes } from 'react';

type CloudImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string;
  onError?: () => void;
};

export default function CloudImage({ src = '', onError, className, alt = '', ...rest }: CloudImageProps) {
  if (!src) {
    return (
      <div
        aria-label={alt || undefined}
        className={`${className || ''} animate-pulse bg-neutral-200/70`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={onError}
      {...rest}
    />
  );
}
