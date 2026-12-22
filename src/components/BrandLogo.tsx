interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-7 h-7 rounded-md',
  md: 'w-8 h-8 rounded-lg',
  lg: 'w-12 h-12 rounded-xl',
};

export const BRAND_LOGO_SRC = '/src/assets/images/ferregest_logo_mark_1797909563971.jpg';

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <img
      src={BRAND_LOGO_SRC}
      alt="Logo de FerreGest"
      referrerPolicy="no-referrer"
      className={`${SIZE_CLASSES[size]} object-cover shrink-0 ring-1 ring-black/10 dark:ring-white/10 ${className}`}
    />
  );
}
