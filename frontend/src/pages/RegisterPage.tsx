import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { AlertBanner } from '../components/UI';

export const RegisterPage: React.FC = () => {
  const { t, toggleLang } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    address: '',
    role: 'Nurse' as 'Nurse' | 'Parent',
    password: '',
    password2: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.username.trim() || !form.email.trim() || !form.password) {
      setError(t('register.requiredError'));
      return;
    }
    if (form.password !== form.password2) {
      setError(t('register.mismatchError'));
      return;
    }

    setSubmitting(true);
    try {
      await api.register({
        ...form,
        username: form.username.trim(),
        email: form.email.trim(),
      });
      setSuccess(
        form.role === 'Nurse' ? t('register.nurseSuccess') : t('register.parentSuccess'),
      );
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('register.failedError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 px-4 py-10 sm:px-6 lg:px-8">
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

      <div className="mx-auto w-full max-w-xl">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-white">{t('register.title')}</h1>
          <p className="mt-1 text-sm text-teal-200">{t('register.subtitle')}</p>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
          {error && (
            <div className="mb-4">
              <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}
          {success && (
            <div className="mb-4">
              <AlertBanner type="success" message={success} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <span className="block text-sm font-medium text-slate-700">
                {t('register.roleLabel')}
              </span>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {(['Nurse', 'Parent'] as const).map((roleOption) => (
                  <button
                    key={roleOption}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, role: roleOption }))}
                    className={`rounded-xl border p-3 text-start transition-colors ${
                      form.role === roleOption
                        ? 'border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-600'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold">{t(`role.${roleOption}`)}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {roleOption === 'Nurse'
                        ? t('register.nurseDesc')
                        : t('register.parentDesc')}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-first-name" className="block text-sm font-medium text-slate-700">
                  {t('register.firstName')}
                </label>
                <input
                  id="reg-first-name"
                  type="text"
                  required
                  value={form.first_name}
                  onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-last-name" className="block text-sm font-medium text-slate-700">
                  {t('register.lastName')}
                </label>
                <input
                  id="reg-last-name"
                  type="text"
                  required
                  value={form.last_name}
                  onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-username" className="block text-sm font-medium text-slate-700">
                  {t('register.username')}
                </label>
                <input
                  id="reg-username"
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                  {t('register.email')}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
                  {t('register.phone')}
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-address" className="block text-sm font-medium text-slate-700">
                  {t('register.address')}
                </label>
                <input
                  id="reg-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                  {t('register.password')}
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-password2" className="block text-sm font-medium text-slate-700">
                  {t('register.confirmPassword')}
                </label>
                <input
                  id="reg-password2"
                  type="password"
                  required
                  value={form.password2}
                  onChange={(e) => setForm((f) => ({ ...f, password2: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? t('register.submitting') : t('register.submit')}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            {t('register.alreadyRegistered')}{' '}
            <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
              {t('register.signInLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
