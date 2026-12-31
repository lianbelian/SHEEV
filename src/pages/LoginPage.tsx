import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, Loader2, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { SheevLogo } from '../components/brand/SheevMascot';
import { loginWithEmail, loginWithGoogle, mapAuthError, resetPassword } from '../services/authService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Mode lupa password inline
  const [forgotMode, setForgotMode] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const validateLogin = (): string | null => {
    if (!email.trim()) return 'Alamat email wajib diisi.';
    if (!EMAIL_REGEX.test(email.trim())) return 'Format alamat email tidak valid.';
    if (!password) return 'Kata sandi wajib diisi.';
    if (password.length < 6) return 'Kata sandi minimal terdiri dari 6 karakter.';
    return null;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const validationError = validateLogin();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    try {
      setLoading(true);
      await loginWithEmail(email, password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setGoogleLoading(true);
      await loginWithGoogle();
      navigate(fromPath, { replace: true });
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Masukkan alamat email yang valid untuk menerima tautan reset kata sandi.');
      return;
    }

    try {
      setResetLoading(true);
      await resetPassword(email);
      setSuccessMsg(
        `Tautan reset kata sandi telah dikirim ke ${email.trim()}. Periksa kotak masuk atau folder spam Anda.`
      );
      setForgotMode(false);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md glass-card rounded-3xl p-6 sm:p-9 animate-fade-up">
        <div className="mb-7">
          <div className="mb-5">
            <SheevLogo showTagline size="md" />
          </div>
          <h2 className="text-2xl font-bold text-[#15370D] dark:text-white">
            {forgotMode ? 'Reset Kata Sandi' : 'Selamat Datang Kembali'}
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
            {forgotMode
              ? 'Masukkan email akun SHEEV Anda untuk menerima tautan pemulihan.'
              : 'Masuk ke ruang kerja SHEEV untuk mengakses data dan spreadsheet Anda.'}
          </p>
        </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
            >
              <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-sm"
            >
              <CheckCircle2 className="w-4.5 h-4.5 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {forgotMode ? (
            <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
              <div>
                <label htmlFor="reset-email" className="block text-sm font-semibold text-[#111827] mb-1.5">
                  Alamat Email
                </label>
                <div className="relative">
                  <Mail className="w-4.5 h-4.5 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#10B981]/30 focus:border-[#10B981]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {resetLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{resetLoading ? 'Mengirim...' : 'Kirim Email Reset'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setErrorMsg(null);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-[#111827] hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="login-email" className="block text-sm font-semibold text-[#111827] mb-1.5">
                    Alamat Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4.5 h-4.5 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#10B981]/30 focus:border-[#10B981]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="block text-sm font-semibold text-[#111827]">
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className="text-xs font-semibold text-[#065F46] hover:text-[#10B981] cursor-pointer"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4.5 h-4.5 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#10B981]/30 focus:border-[#10B981]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#111827] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#15370D] hover:bg-[#234d19] text-[#FFF2B4] font-semibold text-sm shadow-sm transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      <span>Sedang masuk...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk ke SHEEV</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium text-[#64748B]">atau lanjutkan dengan</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#111827] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="w-4.5 h-4.5 animate-spin text-[#10B981]" />
                ) : (
                  <svg className="w-4.5 h-4.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>{googleLoading ? 'Menghubungkan Google...' : 'Masuk dengan Google'}</span>
              </button>

              <p className="mt-6 text-center text-sm text-[#64748B]">
                Belum punya akun SHEEV?{' '}
                <Link to="/register" className="font-semibold text-[#065F46] hover:text-[#10B981]">
                  Daftar sekarang
                </Link>
              </p>
            </>
          )}
      </div>
    </div>
  );
};
