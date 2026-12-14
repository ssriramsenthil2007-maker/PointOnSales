import { useEffect } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { RouterProvider, useRouter } from './context/RouterContext.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ListingsPage } from './pages/ListingsPage.tsx';
import { MyListingsPage } from './pages/MyListingsPage.tsx';
import { RecordsPage } from './pages/RecordsPage.tsx';
import { SellVehiclePage } from './pages/SellVehiclePage.tsx';
import { VehicleDetailsPage } from './pages/VehicleDetailsPage.tsx';
import { animateBoxClick } from './utils/boxMotion.ts';

function AppRoutes() {
  const { pathname } = useRouter();

  let page = <HomePage />;
  if (pathname === '/auth') {
    page = <AuthPage />;
  } else if (pathname === '/listings') {
    page = <ListingsPage />;
  } else if (pathname.startsWith('/vehicles/')) {
    const id = pathname.slice('/vehicles/'.length).split('/')[0];
    if (id) {
      page = <VehicleDetailsPage id={id} />;
    }
  } else if (pathname === '/sell') {
    page = <SellVehiclePage />;
  } else if (pathname.startsWith('/sell/')) {
    const editId = pathname.slice('/sell/'.length).split('/')[0];
    page = <SellVehiclePage editId={editId} />;
  } else if (pathname === '/my-listings') {
    page = <MyListingsPage />;
  } else if (pathname === '/records') {
    page = <RecordsPage />;
  }

  return (
    <div key={pathname} className="animate-page-enter">
      {page}
    </div>
  );
}

export default function App() {
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        '.motion-box, [role="tab"]:not(:disabled), button.motion-btn:not(:disabled), a.motion-btn'
      ) as HTMLElement | null;
      if (interactive) {
        animateBoxClick(interactive, e.clientX, e.clientY);
      }
    };

    const onKeyClick = (e: MouseEvent) => {
      if (e.detail !== 0) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        '.motion-box, [role="tab"]:not(:disabled), button.motion-btn:not(:disabled), a.motion-btn'
      ) as HTMLElement | null;
      if (interactive) {
        animateBoxClick(interactive);
      }
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('click', onKeyClick, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('click', onKeyClick);
    };
  }, []);

  return (
    <AuthProvider>
      <RouterProvider>
        <AppRoutes />
      </RouterProvider>
    </AuthProvider>
  );
}
