import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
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
import type { DashboardSummary } from '../types/api';
import { AlertBanner, EmptyState, LoadingState, StatCard, StatusBadge } from '../components/UI';

export const DashboardPage: React.FC = () => {
  const { user, isAdmin, isParent, isApprovedNurse } = useAuth();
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
      setError(err instanceof ApiError ? err.message : 'Failed to load clinical dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSummary();
  }, []);

  if (loading) return <LoadingState label="Loading NICU clinical overview..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Clinical Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Welcome back, {user?.first_name || user?.username}.{' '}
            {isParent
              ? 'Viewing expressed breast milk and verification updates for your linked infant(s).'
              : 'Real-time NICU newborn registry, EBM inventory, and dual-nurse verification status.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {!isParent && (
            <Link
              to="/babies"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <BabyIcon className="h-4 w-4 text-teal-700" />
              Newborn Registry
            </Link>
          )}
          {isApprovedNurse && (
            <Link
              to="/verifications"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
            >
              <ShieldCheck className="h-4 w-4" />
              Start Milk Verification
            </Link>
          )}
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}

      {/* Admin Pending Nurse Approvals Banner */}
      {isAdmin && summary && summary.pending_nurse_approvals > 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-5 w-5 text-indigo-700" />
            <div>
              <p className="text-sm font-semibold text-indigo-950">
                {summary.pending_nurse_approvals} Nurse account(s) awaiting approval
              </p>
              <p className="text-xs text-indigo-800">
                Review and approve nurse credentials so they can perform two-nurse EBM sign-offs.
              </p>
            </div>
          </div>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            Review Nurses
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={isParent ? 'Linked Infants' : 'Active NICU Infants'}
            value={summary.babies_count}
            sublabel="Enrolled in Tawtheeq"
            icon={<BabyIcon className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="EBM Bottles Stored"
            value={`${summary.bottles_stored} / ${summary.bottles_total}`}
            sublabel={`${summary.total_volume_used_ml} mL fed • ${summary.total_discarded_ml} mL discarded`}
            icon={<Droplets className="h-5 w-5" />}
            accent="slate"
          />
          <StatCard
            label="Awaiting Nurse 2"
            value={summary.verifications_pending}
            sublabel={`${summary.verifications_verified} verified feedings`}
            icon={<Clock className="h-5 w-5" />}
            accent={summary.verifications_pending > 0 ? 'amber' : 'emerald'}
          />
          <StatCard
            label="Safety Alerts (Failed)"
            value={summary.verifications_failed}
            sublabel="Mismatch stops caught"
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

      {/* Recent Verifications */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Two-Nurse Milk Verifications
            </h2>
            <p className="text-xs text-slate-500">
              Latest pre-feeding safety checks and counter-sign status
            </p>
          </div>
          <Link
            to="/verifications"
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            Open Verification Station
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {!summary || summary.recent_verifications.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="No milk verifications recorded yet"
              description="Start a two-nurse verification before administering expressed breast milk to a newborn."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3">Infant</th>
                  <th className="px-6 py-3">Bottle QR</th>
                  <th className="px-6 py-3">Nurse 1</th>
                  <th className="px-6 py-3">Nurse 2</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Timestamp</th>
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
                        {ver.baby_name_en}
                      </Link>
                      <div className="text-xs text-slate-500">{ver.baby_mrn}</div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {ver.bottle_unique_number}
                      {!ver.bottle_belongs_to_baby && (
                        <span className="ml-2 font-sans text-rose-600 font-semibold">
                          (MRN Mismatch)
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{ver.nurse_one_name || '—'}</td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {ver.nurse_two_name || (
                        <span className="text-amber-700">Awaiting counter-sign</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge
                        label={
                          ver.reprint_required
                            ? 'Reprint QR Required'
                            : ver.status.toUpperCase()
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
