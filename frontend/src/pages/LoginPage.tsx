import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Lock, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ApiError } from '../api/client';
import { AlertBanner } from '../components/UI';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t, toggleLang } = useLanguage();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError(t('login.emptyError'));
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('login.failedError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 px-4 py-12 sm:px-6 lg:px-8">
      <div className="absolute top-5 end-5">
        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
        >
          <Globe className="h-4 w-4 text-teal-300" />
          {t('common.switchLang')}
        </button>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-900/40">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">{t('brand.name')}</h1>
          <p className="font-arabic mt-1 text-sm text-teal-300">{t('brand.fullSubtitle')}</p>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-900">{t('login.title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('login.subtitle')}</p>

          {error && (
            <div className="mt-4">
              <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-slate-700">
                {t('login.username')}
              </label>
              <div className="relative mt-1.5">
                <UserIcon className="pointer-events-none absolute top-2.5 start-3 h-4.5 w-4.5 text-slate-400" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t('login.usernamePlaceholder')}
                  className="block w-full rounded-xl border border-slate-300 py-2.5 pe-3 ps-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                {t('login.password')}
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-2.5 start-3 h-4.5 w-4.5 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.passwordPlaceholder')}
                  className="block w-full rounded-xl border border-slate-300 py-2.5 pe-3 ps-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t('login.submitting') : t('login.submit')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t('login.newUserPrompt')}{' '}
            <Link to="/register" className="font-semibold text-teal-700 hover:text-teal-800">
              {t('login.createAccount')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
