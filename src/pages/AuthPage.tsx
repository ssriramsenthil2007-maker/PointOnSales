import { useState } from 'react';
import { BackButton } from '../components/BackButton.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { CITY_OPTIONS } from '../utils/format.ts';

export function AuthPage() {
  const { login, register } = useAuth();
  const { searchParams, navigate } = useRouter();
  const nextPath = searchParams.get('next') || '/';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPw, setShowPw] = useState(false);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(loginIdentifier, loginPassword);
      navigate(nextPath);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        fullName,
        mobile,
        city,
        password: regPassword,
      });
      navigate(nextPath);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen flex flex-col justify-between p-gutter-md md:p-gutter-xl">
      <header className="max-w-md w-full mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-gutter-sm">
          <span className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              directions_car
            </span>
          </span>
          <span className="font-headline text-title-lg text-light-on-surface">
            PointOnSales
          </span>
        </Link>
        <BackButton fallbackTo="/" label="Back" />
      </header>

      <main className="max-w-md w-full mx-auto my-gutter-xl">
        <div className="animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={
                mode === 'login'
                  ? 'py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg transition-colors duration-state-change'
                  : 'py-gutter-sm rounded text-light-on-surface-variant font-label text-label-lg transition-colors duration-state-change'
              }
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={
                mode === 'register'
                  ? 'py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg transition-colors duration-state-change'
                  : 'py-gutter-sm rounded text-light-on-surface-variant font-label text-label-lg transition-colors duration-state-change'
              }
            >
              Register
            </button>
          </div>

          {error && (
            <div className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form key="login" onSubmit={handleLogin} className="animate-slide-down flex flex-col gap-gutter-md">
              <div>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Welcome back
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Sign in to manage your saved vehicles and listings.
                </p>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Mobile Number or Email
                </span>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="+91 98450 72319 or you@example.in"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface">Password</span>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] pl-gutter-md pr-11 py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                  <button
                    type="button"
                    aria-label="Toggle password visibility"
                    onClick={() => setShowPw((prev) => !prev)}
                    className="absolute right-3 text-light-on-surface-variant hover:text-light-primary"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {showPw ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-60"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form key="register" onSubmit={handleRegister} className="animate-slide-down flex flex-col gap-gutter-md">
              <div>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Create your account
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Buy or sell two-wheelers and four-wheelers across India.
                </p>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Full Name</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Mobile Number (+91)
                </span>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">City</span>
                <select
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <option value="">Select your city</option>
                  {CITY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Create Password
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          © 2026 PointOnSales India Pvt. Ltd.
        </p>
      </footer>
    </div>
  );
}
