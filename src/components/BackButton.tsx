import { useRouter } from '../context/RouterContext.tsx';

interface BackButtonProps {
  fallbackTo?: string;
  label?: string;
  className?: string;
}

export function BackButton({
  fallbackTo = '/',
  label = 'Back',
  className = '',
}: BackButtonProps) {
  const { goBack } = useRouter();

  const handleClick = () => {
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140;
    if (delay > 0) {
      window.setTimeout(() => goBack(fallbackTo), delay);
    } else {
      goBack(fallbackTo);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`group motion-btn inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[40px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary hover:text-light-primary ${className}`}
    >
      <span
        className="material-symbols-outlined text-title-md transition-transform duration-150 group-hover:-translate-x-0.5"
        aria-hidden="true"
      >
        arrow_back
      </span>
      <span>{label}</span>
    </button>
  );
}
