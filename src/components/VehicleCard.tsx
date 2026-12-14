import { Link, useRouter } from '../context/RouterContext.tsx';
import type { VehicleListing } from '../types.ts';
import { formatINR, formatKm, getListingTitle } from '../utils/format.ts';
import { VehicleImage } from './VehicleImage.tsx';

interface VehicleCardProps {
  listing: VehicleListing;
  variant?: 'featured' | 'grid';
  index?: number;
}

export function VehicleCard({ listing, variant = 'grid', index = 0 }: VehicleCardProps) {
  const { navigate } = useRouter();
  const title = getListingTitle(listing);
  const isFeatured = variant === 'featured';

  const handleCardClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button')) return;
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180;
    if (delay > 0) {
      window.setTimeout(() => navigate(`/vehicles/${listing.id}`), delay);
    } else {
      navigate(`/vehicles/${listing.id}`);
    }
  };

  return (
    <article
      onClick={handleCardClick}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className="group motion-box animate-card-enter cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col justify-between hover:border-light-primary"
    >
      <div>
        <div className="relative bg-light-surface-container overflow-hidden">
          <Link to={`/vehicles/${listing.id}`} delayNavigateMs={180} className="block overflow-hidden">
            <VehicleImage
              src={listing.photos[0]}
              alt={title}
              type={listing.type}
              className={
                isFeatured
                  ? 'w-full h-52 object-cover motion-zoom-img group-hover:scale-105'
                  : 'w-full h-48 object-cover motion-zoom-img group-hover:scale-105'
              }
            />
          </Link>

          {listing.verified ? (
            <span className="absolute top-3 left-3 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                verified
              </span>
              Verified
            </span>
          ) : (
            <span className="absolute top-3 left-3 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-primary font-label text-label-md">
              {listing.type === '2w' ? '2-Wheeler' : '4-Wheeler'}
            </span>
          )}
        </div>

        <div className={isFeatured ? 'p-gutter-lg flex flex-col gap-gutter-sm' : 'p-gutter-md flex flex-col gap-gutter-xs'}>
          <div className="flex items-start justify-between gap-gutter-sm">
            <Link to={`/vehicles/${listing.id}`} delayNavigateMs={180} className="group-hover:text-light-primary transition-colors">
              <h3 className={isFeatured ? 'font-headline text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors' : 'font-headline text-title-md text-light-on-surface group-hover:text-light-primary transition-colors'}>
                {title}
              </h3>
            </Link>
            <span className={isFeatured ? 'font-headline text-title-lg text-light-primary tabular-nums shrink-0' : 'font-headline text-title-md text-light-primary tabular-nums shrink-0'}>
              {formatINR(listing.price)}
            </span>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {formatKm(listing.kmDriven)} • {listing.fuelType} • {listing.transmission}
            {isFeatured ? ` • ${listing.ownership}` : ''}
          </p>

          <p className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              location_on
            </span>
            {isFeatured ? listing.locality : listing.city}
          </p>
        </div>
      </div>

      <footer
        className={
          isFeatured
            ? 'px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm'
            : 'px-gutter-md py-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm'
        }
      >
        <Link
          to={`/vehicles/${listing.id}`}
          delayNavigateMs={180}
          className={
            isFeatured
              ? 'inline-flex items-center gap-1 font-label text-label-lg text-light-primary hover:underline'
              : 'inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
          }
        >
          <span>View Details</span>
          <span
            className="material-symbols-outlined text-body-md transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          >
            arrow_forward
          </span>
        </Link>
        <Link
          to={`/vehicles/${listing.id}#contact-seller`}
          delayNavigateMs={180}
          className={
            isFeatured
              ? 'motion-btn px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container'
              : 'motion-btn px-gutter-sm py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container'
          }
        >
          Contact Seller
        </Link>
      </footer>
    </article>
  );
}
