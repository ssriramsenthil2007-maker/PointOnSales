export function animateBoxClick(
  element: HTMLElement | null,
  clientX?: number,
  clientY?: number
): void {
  if (!element || typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Replay bounce animation even on rapid clicks
  element.classList.remove('is-box-bouncing');
  void element.offsetWidth;
  element.classList.add('is-box-bouncing');

  const existingTimer = element.dataset.bounceTimerId;
  if (existingTimer) {
    window.clearTimeout(Number(existingTimer));
  }
  const bounceTimer = window.setTimeout(() => {
    element.classList.remove('is-box-bouncing');
    delete element.dataset.bounceTimerId;
  }, 360);
  element.dataset.bounceTimerId = String(bounceTimer);

  // Create expanding radial ripple inside overflow-hidden boxes
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const hasPointer =
    typeof clientX === 'number' &&
    typeof clientY === 'number' &&
    (clientX !== 0 || clientY !== 0);

  const localX = hasPointer ? clientX - rect.left : rect.width / 2;
  const localY = hasPointer ? clientY - rect.top : rect.height / 2;
  const size = Math.max(rect.width, rect.height, 80);

  const ripple = document.createElement('span');
  ripple.className = 'box-ripple-circle';
  ripple.setAttribute('aria-hidden', 'true');
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${localX}px`;
  ripple.style.top = `${localY}px`;

  element.appendChild(ripple);
  window.setTimeout(() => {
    ripple.remove();
  }, 500);
}
