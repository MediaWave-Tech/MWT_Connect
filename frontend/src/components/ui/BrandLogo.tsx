import mwtLogo from '../../assets/mwt-logo.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  surface?: 'light' | 'dark';
  className?: string;
}

const sizeClasses: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-8 w-8 p-1 rounded-lg',
  md: 'h-9 w-9 p-1 rounded-lg',
  lg: 'h-11 w-11 p-1.5 rounded-xl',
};

export function BrandLogo({ size = 'md', surface = 'light', className = '' }: BrandLogoProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-white ${
        surface === 'dark' ? 'ring-1 ring-white/20 shadow-sm' : 'border border-slate-200/80'
      } ${sizeClasses[size]} ${className}`}
    >
      <img
        src={mwtLogo}
        alt="Media Wave Technologies Logo"
        className="h-full w-full object-contain"
      />
    </div>
  );
}
