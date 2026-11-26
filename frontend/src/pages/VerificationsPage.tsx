import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Camera,
  CheckCircle2,
  Eye,
  Fingerprint,
  Footprints,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Baby, EBMBottle, MilkVerification } from '../types/api';
import { AlertBanner, EmptyState, LoadingState, StatusBadge } from '../components/UI';

export const VerificationsPage: React.FC = () => {
  const { user, isApprovedNurse, isNurse, isAdmin } = useAuth();
  const [babies, setBabies] = useState<Baby[]>([]);
  const [bottles, setBottles] = useState<EBMBottle[]>([]);
  const [verifications, setVerifications] = useState<MilkVerification[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [safetyStopAlert, setSafetyStopAlert] = useState<string | null>(null);

  // Start Step 1 Form
  const [startBabyId, setStartBabyId] = useState('');
  const [startBottleId, setStartBottleId] = useState('');
  const [startQrCode, setStartQrCode] = useState('');
  const [startNotes, setStartNotes] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [babyRows, bottleRows, verRows] = await Promise.all([
        api.getBabies(),
        api.getBottles(),
        api.getVerifications(),
      ]);
      setBabies(babyRows);
      setBottles(bottleRows);
      setVerifications(verRows);
      if (selectedId) {
        const stillExists = verRows.find((v) => v.id === selectedId);
        if (!stillExists) setSelectedId(verRows[0]?.id ?? null);
      } else {
        const firstPending = verRows.find((v) => v.status === 'pending');
        setSelectedId(firstPending?.id ?? verRows[0]?.id ?? null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load verification queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeVerification = verifications.find((v) => v.id === selectedId) ?? null;

  const filteredVerifications =
    statusFilter === 'all'
      ? verifications
      : verifications.filter((v) => v.status === statusFilter);

  const handleStartVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSafetyStopAlert(null);

    if (!startBabyId || (!startBottleId && !startQrCode.trim())) {
      setError('Select an infant and either select a bottle or enter/scan a QR code.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.startVerification({
        baby_id: Number(startBabyId),
        bottle_id: startBottleId ? Number(startBottleId) : undefined,
        qr_unique_number: startQrCode.trim() || undefined,
        notes: startNotes.trim(),
      });
      setSelectedId(res.verification_id);
      if (!res.bottle_matches_baby) {
        setSafetyStopAlert(res.message);
      } else {
        setSuccess(res.message);
      }
      setStartNotes('');
      setStartQrCode('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to start verification.');
    } finally {
      setBusy(false);
    }
  };

  const runBiometricCheck = async (kind: 'face' | 'footprint' | 'retina' | 'mother_id') => {
    if (!activeVerification) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      if (kind === 'mother_id') {
        const res = await api.verifyMotherIdOrFingerprint({
          baby_id: activeVerification.baby,
          mother_id_provided: true,
          mother_fingerprint_provided: true,
          verification_id: activeVerification.id,
        });
        setSuccess(res.message);
      } else {
        const res = await api.verifyBiometric(kind, {
          baby_id: activeVerification.baby,
          qr_unique_number: activeVerification.bottle_unique_number,
          verification_id: activeVerification.id,
        });
        setSuccess(res.message);
      }
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Biometric verification check failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleMotherIdEscalation = async (matched: boolean) => {
    if (!activeVerification) return;
    setError(null);
    setSuccess(null);
    setSafetyStopAlert(null);
    setBusy(true);
    try {
      const res = await api.verifyWithMotherID({
        baby_id: activeVerification.baby,
        bottle_id: activeVerification.bottle,
        verification_id: activeVerification.id,
        match_with_mother: matched,
      });
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setSafetyStopAlert(err.message);
        await loadData();
      } else {
        setError(err instanceof ApiError ? err.message : 'Mother ID escalation failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReprintQr = async () => {
    if (!activeVerification) return;
    setBusy(true);
    setError(null);
    try {
      await api.reprintBottleQR(activeVerification.bottle);
      setSuccess('Bottle QR label reprinted. Verification is ready for Nurse 2 counter-sign.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reprint QR label.');
    } finally {
      setBusy(false);
    }
  };

  const handleNurseTwoSignOff = async (verificationId: number) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.nurseTwoVerify(verificationId);
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Nurse 2 verification failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading Two-Nurse Verification Station..." />;

  const isSameAsNurseOne = Boolean(
    activeVerification && user && activeVerification.nurse_one === user.id,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Two-Nurse Milk Verification Station
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Mandatory dual-nurse EBM safety protocol: QR matching, infant biometrics, mother ID
          escalation, and independent Nurse 2 counter-sign.
        </p>
      </div>

      {!isApprovedNurse && (
        <AlertBanner
          type="info"
          title={
            isNurse
              ? 'Nurse Approval Required'
              : isAdmin
                ? 'Administrator Audit Mode'
                : 'Parent Read-Only Audit View'
          }
          message={
            isNurse
              ? 'Your account must be approved by an Admin before you can initiate or counter-sign milk verifications.'
              : isAdmin
                ? 'You can inspect all verifications and audit safety stops. Clinical sign-offs must be executed by two distinct approved Nurses.'
                : 'You are viewing the milk verification history for your linked infant(s).'
          }
        />
      )}

      {safetyStopAlert && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border-2 border-rose-500 bg-rose-50 p-5 text-rose-950 shadow-sm"
        >
          <AlertOctagon className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
          <div>
            <p className="text-base font-bold uppercase tracking-wide text-rose-700">
              Clinical Safety Stop — Do Not Feed
            </p>
            <p className="mt-1 text-sm font-medium">{safetyStopAlert}</p>
          </div>
        </div>
      )}

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Start Step 1 (Approved Nurses only) */}
        {isApprovedNurse && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Step 1 — Nurse 1 Initiation
                </h2>
                <p className="text-xs text-slate-500">
                  Select infant and scan or pick EBM bottle QR
                </p>
              </div>
            </div>

            <form onSubmit={handleStartVerification} className="mt-5 space-y-4">
              <div>
                <label htmlFor="ver-baby" className="block text-xs font-medium text-slate-700">
                  Target Infant *
                </label>
                <select
                  id="ver-baby"
                  required
                  value={startBabyId}
                  onChange={(e) => setStartBabyId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select infant...</option>
                  {babies.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name_en} ({b.mrn})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ver-bottle" className="block text-xs font-medium text-slate-700">
                  Select EBM Bottle
                </label>
                <select
                  id="ver-bottle"
                  value={startBottleId}
                  onChange={(e) => {
                    setStartBottleId(e.target.value);
                    if (e.target.value) setStartQrCode('');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select from hospital EBM stock...</option>
                  {bottles.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.unique_number} — {b.baby_name_en} ({b.volume_ml} mL)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ver-qr" className="block text-xs font-medium text-slate-700">
                  Or Scan / Enter Bottle QR Unique Number
                </label>
                <input
                  id="ver-qr"
                  type="text"
                  value={startQrCode}
                  onChange={(e) => {
                    setStartQrCode(e.target.value);
                    if (e.target.value) setStartBottleId('');
                  }}
                  placeholder="e.g. EBM-2026-001-B02"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>

              <div>
                <label htmlFor="ver-notes" className="block text-xs font-medium text-slate-700">
                  Shift / Feeding Notes
                </label>
                <input
                  id="ver-notes"
                  type="text"
                  value={startNotes}
                  onChange={(e) => setStartNotes(e.target.value)}
                  placeholder="e.g. 14:00 scheduled gavage feed"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {busy ? 'Initiating...' : 'Start Step 1 Verification'}
              </button>
            </form>
          </section>
        )}

        {/* Right Column: Active Verification Workbench */}
        <section
          className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-xs ${
            isApprovedNurse ? 'lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Active Verification Workbench
              </h2>
              <p className="text-xs text-slate-500">
                Select any row below to inspect biometric checks or complete Nurse 2 counter-sign
              </p>
            </div>
            {activeVerification && (
              <StatusBadge
                label={
                  activeVerification.reprint_required
                    ? 'REPRINT QR REQUIRED'
                    : activeVerification.status.toUpperCase()
                }
                variant={
                  activeVerification.status === 'verified'
                    ? 'emerald'
                    : activeVerification.status === 'failed'
                      ? 'rose'
                      : 'amber'
                }
              />
            )}
          </div>

          {!activeVerification ? (
            <div className="mt-6">
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6" />}
                title="No verification selected"
                description="Initiate Step 1 or select an existing verification record from the queue below."
              />
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
                <div>
                  <span className="text-xs text-slate-400">Infant</span>
                  <p className="font-semibold text-slate-900">{activeVerification.baby_name_en}</p>
                  <p className="font-mono text-xs text-slate-500">{activeVerification.baby_mrn}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">EBM Bottle QR</span>
                  <p className="font-mono font-semibold text-slate-900">
                    {activeVerification.bottle_unique_number}
                  </p>
                  <p className="text-xs text-slate-500">
                    {activeVerification.bottle_volume_ml} mL •{' '}
                    {activeVerification.bottle_belongs_to_baby ? (
                      <span className="font-medium text-emerald-700">MRN Matched</span>
                    ) : (
                      <span className="font-semibold text-rose-600">WRONG BABY BOTTLE!</span>
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Sign-Off Nurses</span>
                  <p className="text-xs text-slate-700">
                    <strong>Nurse 1:</strong> {activeVerification.nurse_one_name || '—'}
                  </p>
                  <p className="text-xs text-slate-700">
                    <strong>Nurse 2:</strong> {activeVerification.nurse_two_name || 'Pending'}
                  </p>
                </div>
              </div>

              {activeVerification.failure_reason && (
                <AlertBanner
                  type="error"
                  title="Verification Failed — Do Not Administer"
                  message={activeVerification.failure_reason}
                />
              )}

              {/* Biometric Verification Checks */}
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Biometric &amp; Identity Checks
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        key: 'face' as const,
                        label: 'Face Photo + QR',
                        done: activeVerification.verify_face_with_qr,
                        icon: Camera,
                      },
                      {
                        key: 'footprint' as const,
                        label: 'Footprint + QR',
                        done: activeVerification.verify_footprint_with_qr,
                        icon: Footprints,
                      },
                      {
                        key: 'retina' as const,
                        label: 'Retina Print + QR',
                        done: activeVerification.verify_retina_with_qr,
                        icon: Eye,
                      },
                      {
                        key: 'mother_id' as const,
                        label: 'Mother ID / Fingerprint',
                        done: activeVerification.verify_mother_id_or_fingerprint,
                        icon: Fingerprint,
                      },
                    ]
                  ).map((check) => {
                    const Icon = check.icon;
                    return (
                      <button
                        key={check.key}
                        type="button"
                        disabled={
                          busy || !isApprovedNurse || activeVerification.status !== 'pending'
                        }
                        onClick={() => void runBiometricCheck(check.key)}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm transition-colors disabled:cursor-not-allowed ${
                          check.done
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50/40'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <Icon className="h-4 w-4" />
                          {check.label}
                        </span>
                        {check.done ? (
                          <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                        ) : (
                          <span className="text-xs font-semibold text-teal-700">Verify</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mother ID Mismatch Escalation & Reprint Controls */}
              {isApprovedNurse && activeVerification.status === 'pending' && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                      Exception / Mother ID Escalation
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleMotherIdEscalation(true)}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Matched Mother ID (Reprint QR)
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleMotherIdEscalation(false)}
                        className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        Mismatch — Flag Do Not Feed
                      </button>
                    </div>
                  </div>

                  {activeVerification.reprint_required && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-100/70 p-3 text-xs text-amber-950">
                      <span>
                        <strong>Reprint Required:</strong> Bottle QR label must be reprinted before
                        Nurse 2 can sign off.
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReprintQr()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 font-semibold text-white hover:bg-amber-900"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Reprint Bottle QR Now
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Nurse 2 Final Counter-Sign */}
              {activeVerification.status === 'pending' && isApprovedNurse && (
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/60 p-4 sm:flex-row sm:items-center">
                  <div className="text-xs text-teal-950">
                    <p className="text-sm font-semibold">Step 2 — Independent Nurse 2 Counter-Sign</p>
                    {isSameAsNurseOne ? (
                      <p className="mt-0.5 text-amber-800">
                        You initiated Step 1 as Nurse 1. A different approved nurse must sign in to
                        complete Step 2.
                      </p>
                    ) : !activeVerification.bottle_belongs_to_baby ? (
                      <p className="mt-0.5 text-rose-700 font-semibold">
                        Blocked: Bottle MRN does not match this infant.
                      </p>
                    ) : activeVerification.reprint_required ? (
                      <p className="mt-0.5 text-amber-800">
                        Blocked until bottle QR label is reprinted.
                      </p>
                    ) : (
                      <p className="mt-0.5">
                        Confirm infant identity and bottle label match to clear milk for feeding.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      isSameAsNurseOne ||
                      !activeVerification.bottle_belongs_to_baby ||
                      activeVerification.reprint_required
                    }
                    onClick={() => void handleNurseTwoSignOff(activeVerification.id)}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                  >
                    <UserCheck className="h-4 w-4" />
                    Nurse 2 Confirm Safe to Feed
                  </button>
                </div>
              )}

              {activeVerification.status === 'verified' && (
                <AlertBanner
                  type="success"
                  title="Verified Safe to Feed"
                  message={`Confirmed by ${activeVerification.nurse_one_name} (Nurse 1) and ${activeVerification.nurse_two_name} (Nurse 2).`}
                />
              )}
            </div>
          )}
        </section>
      </div>

      {/* Audit & Queue Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Verification Queue &amp; Audit History
          </h2>
          <div className="flex gap-1.5">
            {(['all', 'pending', 'verified', 'failed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredVerifications.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldAlert className="h-6 w-6" />}
              title="No matching verification records"
              description="Adjust the status filter or initiate a new two-nurse verification."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Infant</th>
                  <th className="px-5 py-3">Bottle QR</th>
                  <th className="px-5 py-3">Nurse 1 → Nurse 2</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVerifications.map((ver) => (
                  <tr
                    key={ver.id}
                    onClick={() => setSelectedId(ver.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === ver.id ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">#{ver.id}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{ver.baby_name_en}</p>
                      <p className="text-xs text-slate-500">{ver.baby_mrn}</p>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs">
                      {ver.bottle_unique_number}
                      {!ver.bottle_belongs_to_baby && (
                        <span className="ml-1.5 font-sans font-semibold text-rose-600">
                          Mismatch
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">
                      {ver.nurse_one_name || '—'} → {ver.nurse_two_name || 'Awaiting Nurse 2'}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge
                        label={
                          ver.reprint_required
                            ? 'Reprint QR'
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
                    <td className="px-5 py-3 text-xs text-slate-500">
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
