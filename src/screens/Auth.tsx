import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navigate } from 'react-router-dom';
import { Wallet, AlertCircle, Mail, Eye, EyeOff, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { cn } from '../logic/utils';

type AuthView = 'form' | 'verify' | 'forgot';

function getAuthErrorMessage(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please double-check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    default:
      return err?.message?.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?$/, '') || 'Something went wrong. Please try again.';
  }
}

export default function Auth() {
  const {
    user,
    signIn,
    signUp,
    resendVerificationEmail,
    checkVerificationAndSignIn,
    signInWithGoogle,
    resetPassword,
  } = useAuth();
  const toast = useToast();

  const [view, setView] = useState<AuthView>('form');
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // If user is already logged in, redirect to dashboard (or onboarding via ProtectedRoute)
  if (user) {
    return <Navigate to="/" replace />;
  }

  const switchMode = (loginMode: boolean) => {
    setIsLogin(loginMode);
    setError('');
    setInfoMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (!isLogin && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        await signIn(trimmedEmail, password);
      } else {
        await signUp(trimmedEmail, password, name.trim() || undefined);
        setResendCooldown(30);
        setView('verify');
      }
    } catch (err: any) {
      if (err?.code === 'auth/email-not-verified') {
        setInfoMessage('Your email address is not verified yet. Please click the link we sent to your inbox.');
        setView('verify');
      } else {
        setError(getAuthErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setError('');
    setInfoMessage('');

    if (!password) {
      // Fallback if password isn't in state
      setView('form');
      setIsLogin(true);
      setInfoMessage('Please sign in with your email and password to continue.');
      return;
    }

    setLoading(true);
    try {
      const verified = await checkVerificationAndSignIn(email.trim(), password);
      if (!verified) {
        setError('Not verified yet. Please open the verification email in your inbox (or spam folder) and click the link first.');
      } else {
        toast.success('Email verified! Welcome to Expensify.');
      }
    } catch (err: any) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setError('');
    setInfoMessage('');

    if (!password) {
      setView('form');
      setIsLogin(true);
      setError('Please enter your password and sign in to resend the verification email.');
      return;
    }

    setLoading(true);
    try {
      const alreadyVerified = await resendVerificationEmail(email.trim(), password);
      if (alreadyVerified) {
        toast.success('Your email is already verified! Signing you in...');
      } else {
        setResendCooldown(30);
        setInfoMessage('A fresh verification link has been sent to your email.');
      }
    } catch (err: any) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(trimmedEmail);
      toast.success('Password reset link sent! Check your inbox.');
      setInfoMessage(`We sent a password reset link to ${trimmedEmail}.`);
      setView('form');
      setIsLogin(true);
    } catch (err: any) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#060608] flex flex-col justify-center px-5 py-6 sm:px-6 lg:px-8 relative overflow-hidden antialiased">
      {/* Decorative background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-brand-green/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-brand-green/5 blur-[100px] pointer-events-none" />

      <div className="max-w-md w-full mx-auto relative z-10 flex flex-col items-center">
        <div className="flex flex-col items-center mb-7">
          <div className="w-14 h-14 bg-brand-green/10 border border-brand-green/20 rounded-2xl flex items-center justify-center mb-3.5 shadow-sm">
            <Wallet className="w-7 h-7 text-brand-green" />
          </div>
          <h1 className="text-3xl font-extrabold text-neutral-900 dark:text-white tracking-tight">Expensify</h1>
          <p className="text-[15px] font-medium text-neutral-500 dark:text-[#A0A0A0] mt-1">Master your money</p>
        </div>

        <div className="w-full bg-white dark:bg-[#0C0C0F] rounded-3xl p-6 shadow-2xl shadow-neutral-200/50 dark:shadow-none border border-neutral-100 dark:border-[#1A1A1E] relative overflow-hidden">
          {view === 'verify' && (
            <div className="text-center py-2">
              <div className="w-16 h-16 bg-brand-green/10 border border-brand-green/20 rounded-2xl mx-auto flex items-center justify-center mb-5 shadow-sm">
                <Mail className="w-8 h-8 text-brand-green" />
              </div>
              <h2 className="text-2xl font-extrabold text-neutral-900 dark:text-white mb-2 tracking-tight">
                Verify your email
              </h2>
              <p className="text-[14px] text-neutral-500 dark:text-[#A0A0A0] leading-relaxed mb-5">
                We sent a verification link to{' '}
                <span className="text-neutral-900 dark:text-white font-semibold break-all">{email}</span>.
                Click the link in your inbox (check spam if needed), then continue below.
              </p>

              {error && (
                <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-500/10 rounded-xl flex items-start gap-2.5 border border-rose-100 dark:border-rose-500/20 text-left">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <p className="text-[13px] font-medium text-rose-700 dark:text-rose-400 leading-relaxed">{error}</p>
                </div>
              )}

              {infoMessage && (
                <div className="mb-4 p-3.5 bg-brand-green/10 rounded-xl flex items-start gap-2.5 border border-brand-green/20 text-left">
                  <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                  <p className="text-[13px] font-medium text-brand-green leading-relaxed">{infoMessage}</p>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleCheckVerified}
                  disabled={loading}
                  className="w-full bg-brand-green hover:bg-brand-green/90 text-white font-semibold h-[52px] rounded-xl transition-all shadow-md text-[15px] disabled:opacity-50 active:scale-[0.98]"
                >
                  {loading ? 'Checking...' : "I've Verified — Continue"}
                </button>

                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={loading || resendCooldown > 0}
                  className="w-full bg-neutral-50 dark:bg-[#15151A] hover:bg-neutral-100 dark:hover:bg-[#1A1A1E] border border-neutral-200 dark:border-[#1A1A1E] text-neutral-700 dark:text-neutral-200 font-semibold h-[46px] rounded-xl transition-all flex items-center justify-center gap-2 text-[14px] disabled:opacity-50"
                >
                  <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
                  {resendCooldown > 0 ? `Resend link in ${resendCooldown}s` : 'Resend Verification Email'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView('form');
                    setError('');
                    setInfoMessage('');
                  }}
                  className="w-full py-2 text-[13px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
                >
                  Use a different email
                </button>
              </div>
            </div>
          )}

          {view === 'forgot' && (
            <div>
              <button
                type="button"
                onClick={() => {
                  setView('form');
                  setError('');
                  setInfoMessage('');
                }}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white mb-4 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </button>

              <h2 className="text-2xl font-extrabold text-neutral-900 dark:text-white mb-2 tracking-tight">
                Reset password
              </h2>
              <p className="text-[14px] text-neutral-500 dark:text-[#A0A0A0] mb-5 leading-relaxed">
                Enter your email address and we'll send you a link to reset your password.
              </p>

              {error && (
                <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-500/10 rounded-xl flex items-start gap-2.5 border border-rose-100 dark:border-rose-500/20">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <p className="text-[13px] font-medium text-rose-700 dark:text-rose-400 leading-relaxed">{error}</p>
                </div>
              )}

              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                    placeholder="you@example.com"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-brand-green hover:bg-brand-green/90 text-white font-semibold h-[52px] rounded-xl transition-all shadow-md disabled:opacity-50 text-[15px] active:scale-[0.98]"
                >
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </button>
              </form>
            </div>
          )}

          {view === 'form' && (
            <>
              {/* Clear Sign In / Create Account Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-100 dark:bg-[#15151A] rounded-2xl mb-6">
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className={cn(
                    'py-2.5 rounded-xl text-[14px] font-semibold transition-all',
                    isLogin
                      ? 'bg-white dark:bg-[#0C0C0F] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                  )}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className={cn(
                    'py-2.5 rounded-xl text-[14px] font-semibold transition-all',
                    !isLogin
                      ? 'bg-white dark:bg-[#0C0C0F] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                  )}
                >
                  Create Account
                </button>
              </div>

              {error && (
                <div className="mb-5 p-3.5 bg-rose-50 dark:bg-rose-500/10 rounded-xl flex items-start gap-2.5 border border-rose-100 dark:border-rose-500/20">
                  <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                  <p className="text-[13px] font-medium text-rose-700 dark:text-rose-400 leading-relaxed">{error}</p>
                </div>
              )}

              {infoMessage && (
                <div className="mb-5 p-3.5 bg-brand-green/10 rounded-xl flex items-start gap-2.5 border border-brand-green/20">
                  <CheckCircle2 className="w-5 h-5 text-brand-green shrink-0 mt-0.5" />
                  <p className="text-[13px] font-medium text-brand-green leading-relaxed">{infoMessage}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                      placeholder="e.g. Alex Johnson"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                    placeholder="you@example.com"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5 ml-1">
                    <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300">
                      Password
                    </label>
                    {isLogin && (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setInfoMessage('');
                          setView('forgot');
                        }}
                        className="text-[13px] font-semibold text-brand-green hover:text-brand-green/80 transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isLogin ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl pl-4 pr-11 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {!isLogin && (
                    <p
                      className={cn(
                        'text-[12px] mt-1.5 ml-1 font-medium transition-colors',
                        password.length >= 6
                          ? 'text-brand-green'
                          : 'text-neutral-400 dark:text-neutral-500'
                      )}
                    >
                      {password.length >= 6 ? '✓ Password length looks good' : 'Must be at least 6 characters'}
                    </p>
                  )}
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-brand-green hover:bg-brand-green/90 text-white font-semibold h-[52px] rounded-xl transition-all shadow-md disabled:opacity-50 text-[15px] active:scale-[0.98]"
                  >
                    {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
                  </button>
                </div>
              </form>

              <div className="relative my-6 flex items-center justify-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-neutral-200 dark:border-[#1A1A1E]" />
                </div>
                <span className="relative bg-white dark:bg-[#0C0C0F] px-4 text-[13px] font-medium text-neutral-400 dark:text-neutral-500">
                  Or continue with
                </span>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full bg-white dark:bg-[#15151A] hover:bg-neutral-50 dark:hover:bg-[#1A1A1E] border border-neutral-200 dark:border-[#1A1A1E] text-neutral-700 dark:text-white font-semibold h-[52px] rounded-xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 shadow-sm text-[15px] active:scale-[0.98]"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
