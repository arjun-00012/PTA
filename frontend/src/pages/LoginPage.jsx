import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export const PENDING_CART_KEY = 'pta_pending_cart_item';

export default function LoginPage({ initialMode = 'login' }) {
  const { isAuthenticated, isAdmin, login, register } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  const notice = location.state?.reason || '';
  const returnTo = location.state?.from || '/';

  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/admin' : returnTo} replace />;
  }

  const flushPendingItemAndNavigate = (signedInUser) => {
    if (signedInUser.is_staff) {
      sessionStorage.removeItem(PENDING_CART_KEY);
      navigate('/admin', { replace: true });
      return;
    }

    const raw = sessionStorage.getItem(PENDING_CART_KEY);
    if (raw) {
      try {
        const pending = JSON.parse(raw);
        sessionStorage.removeItem(PENDING_CART_KEY);
        if (pending?.product) {
          addItem(pending.product, pending.variant || null, pending.quantity || 1);
          navigate('/checkout', { replace: true });
          return;
        }
      } catch {
        sessionStorage.removeItem(PENDING_CART_KEY);
      }
    }
    navigate(returnTo, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (mode === 'login') {
        const me = await login(username.trim(), password);
        flushPendingItemAndNavigate(me);
      } else {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const [firstName, ...rest] = fullName.trim().split(/\s+/);
        const me = await register({
          username: username.trim(),
          email: email.trim(),
          first_name: firstName || '',
          last_name: rest.join(' '),
          password,
        });
        flushPendingItemAndNavigate(me);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAF7] px-4 pb-16 pt-24 sm:pt-28">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] transition hover:text-[#D32027]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-jar">
          {/* Brand tri-color top bar */}
          <div className="flex h-1.5 w-full">
            <div className="flex-1 bg-[#D32027]" />
            <div className="w-20 bg-[#F4C400]" />
            <div className="flex-1 bg-[#2E8B31]" />
          </div>

          <div className="p-7 sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#2E8B31]/25 bg-white p-1 shadow-sm">
                <img
                  src="/images/pta-logo.webp"
                  alt="PTA Pickles"
                  className="h-full w-full object-contain"
                />
              </div>
              <h1 className="mt-4 font-display text-2xl font-semibold text-[#1F2937]">
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </h1>
              <p className="mt-1 text-sm text-[#4B5563]">
                {mode === 'login'
                  ? 'Sign in with your username and password to continue.'
                  : 'Register in seconds to order authentic Kerala pickles.'}
              </p>
            </div>

            {notice && !error && (
              <div className="mt-5 rounded-xl border border-[#F4C400]/60 bg-[#FFF9DB] px-3.5 py-2.5 text-sm font-medium text-[#1F2937]">
                {notice}
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#D32027]/25 bg-[#FDECEC] p-3 text-sm text-[#D32027]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#4B5563]">
                    Full Name *
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Arun Kumar"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#4B5563]">
                  Username *
                </label>
                <input
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#4B5563]">
                    Email Address *
                  </label>
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#4B5563]">
                  Password *
                </label>
                <input
                  required
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#4B5563]">
                    Confirm Password *
                  </label>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-60 ${
                  mode === 'login'
                    ? 'bg-[#D32027] hover:bg-[#A8161C]'
                    : 'bg-[#2E8B31] hover:bg-[#226B25]'
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                  </>
                ) : mode === 'login' ? (
                  'Login'
                ) : (
                  'Register'
                )}
              </button>
            </form>

            {/* Simple Register / Login link right below the button */}
            <div className="mt-5 text-center text-sm text-[#4B5563]">
              {mode === 'login' ? (
                <>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="font-bold text-[#2E8B31] underline underline-offset-4 transition hover:text-[#D32027]"
                  >
                    Register
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="font-bold text-[#D32027] underline underline-offset-4 transition hover:text-[#2E8B31]"
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
