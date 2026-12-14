import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  hash: string;
  searchParams: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  goBack: (fallbackTo?: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function readHistoryIdx(): number {
  const state = window.history.state as { __posIdx?: number } | null;
  return typeof state?.__posIdx === 'number' ? state.__posIdx : 0;
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
    idx: readHistoryIdx(),
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
        hash: window.location.hash || '',
        idx: readHistoryIdx(),
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentIdx = readHistoryIdx();
    const nextIdx = options?.replace ? currentIdx : currentIdx + 1;

    if (options?.replace) {
      window.history.replaceState({ __posIdx: nextIdx }, '', nextUrl);
    } else {
      window.history.pushState({ __posIdx: nextIdx }, '', nextUrl);
    }
    setLocationState({
      pathname: url.pathname || '/',
      search: url.search || '',
      hash: url.hash || '',
      idx: nextIdx,
    });

    if (url.hash) {
      const targetId = url.hash.slice(1);
      requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0 });
        }
      });
    } else {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const goBack = useCallback(
    (fallbackTo = '/') => {
      if (readHistoryIdx() > 0) {
        window.history.back();
      } else {
        navigate(fallbackTo);
      }
    },
    [navigate]
  );

  const searchParams = useMemo(() => new URLSearchParams(locationState.search), [locationState.search]);

  const value = useMemo(
    () => ({
      pathname: locationState.pathname,
      search: locationState.search,
      hash: locationState.hash,
      searchParams,
      navigate,
      goBack,
    }),
    [locationState, searchParams, navigate, goBack]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return ctx;
}

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  delayNavigateMs?: number;
}

export function Link({ to, onClick, delayNavigateMs, className, ...rest }: LinkProps) {
  const { navigate } = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    e.preventDefault();

    const shouldDelay =
      typeof delayNavigateMs === 'number'
        ? delayNavigateMs
        : className?.includes('motion-box')
          ? 180
          : 0;

    if (shouldDelay > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.setTimeout(() => {
        navigate(to);
      }, shouldDelay);
    } else {
      navigate(to);
    }
  };

  return <a href={to} onClick={handleClick} className={className} {...rest} />;
}
