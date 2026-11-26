import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Baby as BabyIcon,
  CheckCircle2,
  Clock,
  Droplets,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { DashboardSummary } from '../types/api';
import { AlertBanner, EmptyState, LoadingState, StatCard, StatusBadge } from '../components/UI';

export const DashboardPage: React.FC = () => {
  const { user, isAdmin, isParent, isApprovedNurse } = useAuth();
  const { t, isRtl } = useLanguage();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('dashboard.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <LoadingState label={t('dashboard.loading')} />;

  const DirectionArrow = isRtl ? ArrowLeft : ArrowRight;
  const displayName = user?.first_name || user?.username || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('dashboard.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isParent
              ? t('dashboard.welcomeParent', { name: displayName })
              : t('dashboard.welcomeStaff', { name: displayName })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {!isParent && (
            <Link
              to="/babies"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <BabyIcon className="h-4 w-4 text-teal-700" />
              {t('nav.babies')}
            </Link>
          )}
          {isApprovedNurse && (
            <Link
              to="/verifications"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
            >
              <ShieldCheck className="h-4 w-4" />
              {t('dashboard.startVerify')}
            </Link>
          )}
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}

      {isAdmin && summary && summary.pending_nurse_approvals > 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-5 w-5 text-indigo-700" />
            <div>
              <p className="text-sm font-semibold text-indigo-950">
                {t('dashboard.pendingNursesTitle', { count: summary.pending_nurse_approvals })}
              </p>
              <p className="text-xs text-indigo-800">{t('dashboard.pendingNursesDesc')}</p>
            </div>
          </div>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            {t('dashboard.reviewNurses')}
            <DirectionArrow className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={isParent ? t('dashboard.kpiLinkedInfants') : t('dashboard.kpiActiveInfants')}
            value={summary.babies_count}
            sublabel={t('dashboard.kpiEnrolled')}
            icon={<BabyIcon className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label={t('dashboard.kpiBottlesStored')}
            value={`${summary.bottles_stored} / ${summary.bottles_total}`}
            sublabel={t('dashboard.kpiVolumeSummary', {
              used: summary.total_volume_used_ml,
              discarded: summary.total_discarded_ml,
            })}
            icon={<Droplets className="h-5 w-5" />}
            accent="slate"
          />
          <StatCard
            label={t('dashboard.kpiAwaitingNurse2')}
            value={summary.verifications_pending}
            sublabel={t('dashboard.kpiVerifiedFeedings', {
              count: summary.verifications_verified,
            })}
            icon={<Clock className="h-5 w-5" />}
            accent={summary.verifications_pending > 0 ? 'amber' : 'emerald'}
          />
          <StatCard
            label={t('dashboard.kpiSafetyAlerts')}
            value={summary.verifications_failed}
            sublabel={t('dashboard.kpiMismatchStops')}
            icon={
              summary.verifications_failed > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )
            }
            accent={summary.verifications_failed > 0 ? 'rose' : 'emerald'}
          />
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('dashboard.recentTitle')}
            </h2>
            <p className="text-xs text-slate-500">{t('dashboard.recentSubtitle')}</p>
          </div>
          <Link
            to="/verifications"
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            {t('dashboard.openStation')}
            <DirectionArrow className="h-4 w-4" />
          </Link>
        </div>

        {!summary || summary.recent_verifications.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title={t('dashboard.emptyVerificationsTitle')}
              description={t('dashboard.emptyVerificationsDesc')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-start text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 text-start">{t('dashboard.colInfant')}</th>
                  <th className="px-6 py-3 text-start">{t('dashboard.colBottleQr')}</th>
                  <th className="px-6 py-3 text-start">{t('dashboard.colNurse1')}</th>
                  <th className="px-6 py-3 text-start">{t('dashboard.colNurse2')}</th>
                  <th className="px-6 py-3 text-start">{t('common.status')}</th>
                  <th className="px-6 py-3 text-start">{t('common.timestamp')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.recent_verifications.map((ver) => (
                  <tr key={ver.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <Link
                        to={`/babies/${ver.baby}`}
                        className="font-medium text-slate-900 hover:text-teal-700"
                      >
                        {isRtl ? ver.baby_name_ar || ver.baby_name_en : ver.baby_name_en}
                      </Link>
                      <div className="text-xs text-slate-500">{ver.baby_mrn}</div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {ver.bottle_unique_number}
                      {!ver.bottle_belongs_to_baby && (
                        <span className="ms-2 font-sans font-semibold text-rose-600">
                          {t('dashboard.mrnMismatch')}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{ver.nurse_one_name || '—'}</td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {ver.nurse_two_name || (
                        <span className="text-amber-700">{t('dashboard.awaitingCounterSign')}</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge
                        label={
                          ver.reprint_required
                            ? t('verStatus.reprint')
                            : t(`verStatus.${ver.status}`)
                        }
                        variant={
                          ver.status === 'verified'
                            ? 'emerald'
                            : ver.status === 'failed'
                              ? 'rose'
                              : 'amber'
                        }
                      />
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500">
                      {new Date(ver.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
