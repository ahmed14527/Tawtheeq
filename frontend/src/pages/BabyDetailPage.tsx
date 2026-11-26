import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Droplets,
  Eye,
  Footprints,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  Baby,
  BabyEBMStats,
  BiometricPhoto,
  EBMBottle,
  EBMUse,
  MilkVerification,
  MotherIDRecord,
  MotherInfo,
} from '../types/api';
import { AlertBanner, EmptyState, LoadingState, Modal, StatusBadge } from '../components/UI';

type TabKey = 'overview' | 'biometrics' | 'bottles' | 'usage' | 'verifications';

export const BabyDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const babyId = Number(id);
  const { isParent } = useAuth();
  const { t, isRtl } = useLanguage();

  const [tab, setTab] = useState<TabKey>('overview');
  const [baby, setBaby] = useState<Baby | null>(null);
  const [motherInfo, setMotherInfo] = useState<MotherInfo | null>(null);
  const [motherId, setMotherId] = useState<MotherIDRecord | null>(null);
  const [facePhotos, setFacePhotos] = useState<BiometricPhoto[]>([]);
  const [footPrints, setFootPrints] = useState<BiometricPhoto[]>([]);
  const [retinaPrints, setRetinaPrints] = useState<BiometricPhoto[]>([]);
  const [bottles, setBottles] = useState<EBMBottle[]>([]);
  const [uses, setUses] = useState<EBMUse[]>([]);
  const [stats, setStats] = useState<BabyEBMStats | null>(null);
  const [verifications, setVerifications] = useState<MilkVerification[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [motherModalOpen, setMotherModalOpen] = useState(false);
  const [motherForm, setMotherForm] = useState({
    name_en: '',
    name_ar: '',
    age: 28,
    mother_mrn: '',
    gravida: 1,
    para: 1,
    abortion: 0,
    delivery_date: new Date().toISOString().slice(0, 10),
    delivery_type: 'Normal' as 'Normal' | 'C-Section',
  });

  const [bottleModalOpen, setBottleModalOpen] = useState(false);
  const [bottleForm, setBottleForm] = useState({
    order: 1,
    bottle_number: 1,
    unique_number: '',
    volume_ml: 45,
    date_expressed: new Date().toISOString().slice(0, 10),
    date_delivered: new Date().toISOString().slice(0, 10),
    expires_at: '',
    variable_volume: false,
    notes: '',
  });

  const [useModalOpen, setUseModalOpen] = useState(false);
  const [useForm, setUseForm] = useState({
    ebm_bottle: '',
    volume_used_ml: '',
    notes: '',
  });

  const [qrBottle, setQrBottle] = useState<EBMBottle | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        babyData,
        mInfos,
        mIds,
        faces,
        feet,
        retinas,
        bottleRows,
        useRows,
        statsData,
        verRows,
      ] = await Promise.all([
        api.getBaby(babyId),
        api.getMotherInfos(babyId),
        api.getMotherIDs(babyId),
        api.getFacePhotos(babyId),
        api.getFootPrints(babyId),
        api.getRetinaPrints(babyId),
        api.getBottles({ baby: babyId }),
        api.getEBMUses({ ebm_bottle__baby: babyId }),
        api.getBabyEBMStats(babyId),
        api.getVerifications({ baby: babyId }),
      ]);
      setBaby(babyData);
      setMotherInfo(mInfos[0] ?? null);
      setMotherId(mIds[0] ?? null);
      setFacePhotos(faces);
      setFootPrints(feet);
      setRetinaPrints(retinas);
      setBottles(bottleRows);
      setUses(useRows);
      setStats(statsData);
      setVerifications(verRows);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('babyDetail.notFound'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (Number.isFinite(babyId)) {
      void loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [babyId]);

  const handleSaveMother = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (motherInfo) {
        await api.updateMotherInfo(motherInfo.id, motherForm);
      } else {
        await api.createMotherInfo({ ...motherForm, baby: babyId });
      }
      setMotherModalOpen(false);
      setSuccess(t('babyDetail.savedMotherMsg'));
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.loading'));
    }
  };

  const handleUpload = async (
    kind: 'face' | 'footprint' | 'retina' | 'mother_id',
    file: File | null,
  ) => {
    if (!file) return;
    setError(null);
    try {
      if (kind === 'face') await api.uploadFacePhoto(babyId, file);
      if (kind === 'footprint') await api.uploadFootPrint(babyId, file);
      if (kind === 'retina') await api.uploadRetinaPrint(babyId, file);
      if (kind === 'mother_id') await api.uploadMotherID(babyId, file);
      setSuccess(t('babyDetail.uploadedImgMsg'));
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed');
    }
  };

  const handleCreateBottle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createBottle({
        baby: babyId,
        order: Number(bottleForm.order),
        bottle_number: Number(bottleForm.bottle_number),
        unique_number: bottleForm.unique_number.trim(),
        volume_ml: Number(bottleForm.volume_ml),
        date_expressed: bottleForm.date_expressed,
        date_delivered: bottleForm.date_delivered,
        expires_at: bottleForm.expires_at || null,
        variable_volume: bottleForm.variable_volume,
        notes: bottleForm.notes,
        auto_generate_qr: true,
      });
      setBottleModalOpen(false);
      setSuccess(t('babyDetail.createdBottleMsg'));
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to log bottle');
    }
  };

  const handleLogUse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createEBMUse({
        ebm_bottle: Number(useForm.ebm_bottle),
        volume_used_ml: Number(useForm.volume_used_ml),
        notes: useForm.notes,
      });
      setUseModalOpen(false);
      setUseForm({ ebm_bottle: '', volume_used_ml: '', notes: '' });
      setSuccess(t('babyDetail.loggedUseMsg'));
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to log usage');
    }
  };

  if (loading) return <LoadingState label={t('babyDetail.loading')} />;
  if (!baby) {
    return <AlertBanner type="error" message={error || t('babyDetail.notFound')} />;
  }

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const primaryName = isRtl ? baby.name_ar : baby.name_en;
  const secondaryName = isRtl ? baby.name_en : baby.name_ar;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/babies"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-700"
          >
            <BackIcon className="h-3.5 w-3.5" />
            {t('babyDetail.back')}
          </Link>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{primaryName}</h1>
            <span dir={isRtl ? 'ltr' : 'rtl'} className="font-arabic text-lg text-slate-600">
              {secondaryName}
            </span>
            <StatusBadge label={baby.mrn} variant="teal" />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {t('babyDetail.metaLine', {
              dob: baby.date_of_birth,
              days: baby.days_of_life,
              ga: baby.gestational_age_at_birth,
              cga: baby.corrected_gestational_age,
              weight: baby.birth_weight,
            })}
          </p>
        </div>
        <Link
          to="/verifications"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <ShieldCheck className="h-4 w-4" />
          {t('babyDetail.stationBtn')}
        </Link>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

      <div className="no-print flex gap-1 overflow-x-auto border-b border-slate-200">
        {(
          [
            ['overview', t('babyDetail.tabOverview')],
            [
              'biometrics',
              t('babyDetail.tabBiometrics', {
                count: facePhotos.length + footPrints.length + retinaPrints.length,
              }),
            ],
            ['bottles', t('babyDetail.tabBottles', { count: bottles.length })],
            ['usage', t('babyDetail.tabUsage', { count: uses.length })],
            ['verifications', t('babyDetail.tabVerifications', { count: verifications.length })],
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === key
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              {t('babyDetail.admissionTitle')}
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400">{t('babies.mrn')}</dt>
                <dd className="font-mono font-semibold text-slate-900">{baby.mrn}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">{t('babies.fieldVisit').replace(' *', '')}</dt>
                <dd className="font-medium text-slate-800">{baby.visit_number}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">
                  {t('babies.fieldPassport').replace(' *', '')}
                </dt>
                <dd className="font-medium text-slate-800">{baby.passport_or_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">
                  {t('babies.fieldBirthCert').replace(' *', '')}
                </dt>
                <dd className="font-medium text-slate-800">{baby.birth_certificate_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">
                  {t('babies.fieldGender').replace(' *', '')}
                </dt>
                <dd className="font-medium text-slate-800">{t(`gender.${baby.gender}`)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">{t('role.Parent')}</dt>
                <dd className="font-medium text-slate-800">
                  {baby.parent_full_name || t('babyDetail.unassigned')}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {t('babyDetail.motherTitle')}
              </h2>
              {!isParent && (
                <button
                  type="button"
                  onClick={() => {
                    if (motherInfo) {
                      setMotherForm({
                        name_en: motherInfo.name_en,
                        name_ar: motherInfo.name_ar,
                        age: motherInfo.age,
                        mother_mrn: motherInfo.mother_mrn,
                        gravida: motherInfo.gravida,
                        para: motherInfo.para,
                        abortion: motherInfo.abortion,
                        delivery_date: motherInfo.delivery_date,
                        delivery_type: motherInfo.delivery_type,
                      });
                    }
                    setMotherModalOpen(true);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {motherInfo ? t('babyDetail.editMother') : t('babyDetail.addMother')}
                </button>
              )}
            </div>

            {motherInfo ? (
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-400">{t('babyDetail.motherName')}</dt>
                  <dd className="font-medium text-slate-900">
                    {isRtl ? motherInfo.name_ar : motherInfo.name_en}
                  </dd>
                  <dd dir={isRtl ? 'ltr' : 'rtl'} className="font-arabic text-xs text-slate-500">
                    {isRtl ? motherInfo.name_en : motherInfo.name_ar}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">{t('babyDetail.motherMrnAge')}</dt>
                  <dd className="font-medium text-slate-800">
                    {motherInfo.mother_mrn} • {t('babyDetail.yearsUnit', { age: motherInfo.age })}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">{t('babyDetail.obstetricHistory')}</dt>
                  <dd className="font-medium text-slate-800">
                    G{motherInfo.gravida} P{motherInfo.para} A{motherInfo.abortion}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">{t('babyDetail.deliveryTypeDate')}</dt>
                  <dd className="font-medium text-slate-800">
                    {motherInfo.delivery_type === 'Normal'
                      ? t('babyDetail.deliveryNormal')
                      : t('babyDetail.deliveryCSection')}{' '}
                    • {motherInfo.delivery_date}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-4 text-sm text-slate-500">{t('babyDetail.noMotherInfo')}</p>
            )}

            <div className="mt-6 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">
                  {t('babyDetail.motherIdTitle')}
                </h3>
                {!isParent && !motherId && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100">
                    <Upload className="h-3.5 w-3.5" />
                    {t('babyDetail.uploadIdScan')}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUpload('mother_id', e.target.files?.[0] ?? null)}
                    />
                  </label>
                )}
              </div>
              {motherId ? (
                <div className="mt-3">
                  <img
                    src={motherId.id_image}
                    alt={t('babyDetail.motherIdTitle')}
                    className="h-40 w-full rounded-xl border border-slate-200 object-cover"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    {t('babyDetail.scannedAt', {
                      date: new Date(motherId.scanned_at).toLocaleString(),
                    })}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">{t('babyDetail.noMotherId')}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'biometrics' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {(
            [
              {
                key: 'face' as const,
                title: t('babyDetail.facePhotos'),
                icon: <Camera className="h-4 w-4 text-teal-700" />,
                items: facePhotos,
              },
              {
                key: 'footprint' as const,
                title: t('babyDetail.footprints'),
                icon: <Footprints className="h-4 w-4 text-teal-700" />,
                items: footPrints,
              },
              {
                key: 'retina' as const,
                title: t('babyDetail.retinaPrints'),
                icon: <Eye className="h-4 w-4 text-teal-700" />,
                items: retinaPrints,
              },
            ]
          ).map((section) => (
            <div key={section.key} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {section.icon}
                  <h3 className="text-sm font-semibold text-slate-900">{section.title}</h3>
                </div>
                {!isParent && (
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100">
                    <Upload className="h-3.5 w-3.5" />
                    {t('common.upload')}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUpload(section.key, e.target.files?.[0] ?? null)}
                    />
                  </label>
                )}
              </div>
              {section.items.length === 0 ? (
                <p className="mt-6 text-center text-xs text-slate-400">
                  {t('babyDetail.noBiometricYet', { type: section.title })}
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {section.items.map((item) => (
                    <div key={item.id} className="overflow-hidden rounded-xl border border-slate-200">
                      <img
                        src={item.photo || item.image}
                        alt={`${section.title} #${item.id}`}
                        className="h-40 w-full object-cover"
                      />
                      <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500">
                        {t('babyDetail.capturedAt', {
                          date: new Date(item.captured_at).toLocaleString(),
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'bottles' && (
        <div className="space-y-4">
          {!isParent && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setBottleForm((prev) => ({
                    ...prev,
                    bottle_number: bottles.length + 1,
                    order: bottles.length + 1,
                    unique_number: `EBM-${baby.mrn}-B${String(bottles.length + 1).padStart(2, '0')}`,
                  }));
                  setBottleModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                {t('babyDetail.logBottleBtn')}
              </button>
            </div>
          )}

          {bottles.length === 0 ? (
            <EmptyState
              icon={<Droplets className="h-6 w-6" />}
              title={t('babyDetail.noBottlesTitle')}
              description={t('babyDetail.noBottlesDesc')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {bottles.map((b) => (
                <div
                  key={b.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {b.unique_number}
                      </span>
                      <StatusBadge
                        label={t(`bottleStatus.${b.status}`)}
                        variant={
                          b.status === 'stored'
                            ? 'emerald'
                            : b.status === 'discarded'
                              ? 'amber'
                              : 'slate'
                        }
                      />
                    </div>
                    <p className="text-sm text-slate-700">
                      #{b.bottle_number} • <strong>{b.volume_ml} mL</strong>{' '}
                      {b.variable_volume && t('babyDetail.variableVolume')}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t('babyDetail.expressedDelivered', {
                        exp: b.date_expressed,
                        del: b.date_delivered,
                      })}
                    </p>
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setQrBottle(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        {t('babyDetail.viewPrintQr')}
                      </button>
                      {!isParent && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.reprintBottleQR(b.id);
                            setSuccess(t('babyDetail.reprintedQrMsg', { code: b.unique_number }));
                            await loadAll();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          {t('babyDetail.reprintQr')}
                        </button>
                      )}
                    </div>
                  </div>
                  {b.qr_code_url && (
                    <img
                      src={b.qr_code_url}
                      alt={`QR ${b.unique_number}`}
                      className="h-24 w-24 shrink-0 rounded-xl border border-slate-200 bg-white p-1"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'usage' && (
        <div className="space-y-5">
          {stats && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">{t('babyDetail.totalFed')}</p>
                <p className="mt-1 text-xl font-bold text-teal-700">{stats.total_volume_used} mL</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">{t('babyDetail.discardedVolume')}</p>
                <p className="mt-1 text-xl font-bold text-amber-700">
                  {stats.total_discarded_volume} mL
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">{t('babyDetail.usedDiscardEvents')}</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {stats.total_used_bottles} / {stats.total_milk_discards}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">{t('babyDetail.availableVariable')}</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {stats.available_bottles} / {stats.total_variable_ebm_bottles}
                </p>
              </div>
            </div>
          )}

          {!isParent && bottles.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setUseModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                {t('babyDetail.recordUseBtn')}
              </button>
            </div>
          )}

          {uses.length === 0 ? (
            <EmptyState
              icon={<Droplets className="h-6 w-6" />}
              title={t('babyDetail.noUsageTitle')}
              description={t('babyDetail.noUsageDesc')}
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3 text-start">{t('babyDetail.colBottle')}</th>
                    <th className="px-5 py-3 text-start">{t('babyDetail.colUsedMl')}</th>
                    <th className="px-5 py-3 text-start">{t('babyDetail.colDiscardedMl')}</th>
                    <th className="px-5 py-3 text-start">{t('babyDetail.colRecordedBy')}</th>
                    <th className="px-5 py-3 text-start">{t('common.date')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {uses.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-mono text-xs">{u.bottle_unique_number}</td>
                      <td className="px-5 py-3 font-semibold text-teal-800">{u.volume_used_ml} mL</td>
                      <td className="px-5 py-3 text-amber-700">{u.discarded_volume_ml ?? 0} mL</td>
                      <td className="px-5 py-3 text-slate-600">{u.recorded_by_username || '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {new Date(u.used_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'verifications' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          {verifications.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6" />}
                title={t('babyDetail.noVerTitle')}
                description={t('babyDetail.noVerDesc')}
              />
            </div>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3 text-start">{t('dashboard.colBottleQr')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard.colNurse1')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard.colNurse2')}</th>
                  <th className="px-5 py-3 text-start">{t('babyDetail.colBiometrics')}</th>
                  <th className="px-5 py-3 text-start">{t('common.status')}</th>
                  <th className="px-5 py-3 text-start">{t('common.time')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {verifications.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-3 font-mono text-xs">{v.bottle_unique_number}</td>
                    <td className="px-5 py-3">{v.nurse_one_name || '—'}</td>
                    <td className="px-5 py-3">{v.nurse_two_name || t('common.pending')}</td>
                    <td className="px-5 py-3 text-xs">
                      {[
                        v.verify_face_with_qr && t('babyDetail.facePhotos'),
                        v.verify_footprint_with_qr && t('babyDetail.footprints'),
                        v.verify_retina_with_qr && t('babyDetail.retinaPrints'),
                        v.verify_mother_id_or_fingerprint && t('babyDetail.motherIdTitle'),
                      ]
                        .filter(Boolean)
                        .join('، ') || t('common.none')}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge
                        label={t(`verStatus.${v.status}`)}
                        variant={
                          v.status === 'verified'
                            ? 'emerald'
                            : v.status === 'failed'
                              ? 'rose'
                              : 'amber'
                        }
                      />
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {new Date(v.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <Modal
        open={motherModalOpen}
        title={t('babyDetail.motherModalTitle')}
        onClose={() => setMotherModalOpen(false)}
      >
        <form onSubmit={handleSaveMother} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babies.fieldNameEn')}
              </label>
              <input
                required
                value={motherForm.name_en}
                onChange={(e) => setMotherForm((f) => ({ ...f, name_en: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babies.fieldNameAr')}
              </label>
              <input
                required
                dir="rtl"
                value={motherForm.name_ar}
                onChange={(e) => setMotherForm((f) => ({ ...f, name_ar: e.target.value }))}
                className="font-arabic mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.motherMrnField')}
              </label>
              <input
                required
                value={motherForm.mother_mrn}
                onChange={(e) => setMotherForm((f) => ({ ...f, mother_mrn: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.ageField')}
              </label>
              <input
                type="number"
                required
                min="14"
                max="65"
                value={motherForm.age}
                onChange={(e) => setMotherForm((f) => ({ ...f, age: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.gravidaField')}
              </label>
              <input
                type="number"
                min="0"
                required
                value={motherForm.gravida}
                onChange={(e) => setMotherForm((f) => ({ ...f, gravida: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.paraField')}
              </label>
              <input
                type="number"
                min="0"
                required
                value={motherForm.para}
                onChange={(e) => setMotherForm((f) => ({ ...f, para: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.abortionField')}
              </label>
              <input
                type="number"
                min="0"
                required
                value={motherForm.abortion}
                onChange={(e) =>
                  setMotherForm((f) => ({ ...f, abortion: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.deliveryTypeField')}
              </label>
              <select
                value={motherForm.delivery_type}
                onChange={(e) =>
                  setMotherForm((f) => ({
                    ...f,
                    delivery_type: e.target.value as 'Normal' | 'C-Section',
                  }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Normal">{t('babyDetail.deliveryNormal')}</option>
                <option value="C-Section">{t('babyDetail.deliveryCSection')}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.deliveryDateField')}
              </label>
              <input
                type="date"
                required
                value={motherForm.delivery_date}
                onChange={(e) => setMotherForm((f) => ({ ...f, delivery_date: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setMotherModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t('babyDetail.saveMotherBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={bottleModalOpen}
        title={t('babyDetail.bottleModalTitle')}
        subtitle={t('babyDetail.bottleModalSubtitle')}
        onClose={() => setBottleModalOpen(false)}
      >
        <form onSubmit={handleCreateBottle} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.uniqueQrField')}
              </label>
              <input
                required
                value={bottleForm.unique_number}
                onChange={(e) => setBottleForm((f) => ({ ...f, unique_number: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.volumeField')}
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={bottleForm.volume_ml}
                onChange={(e) =>
                  setBottleForm((f) => ({ ...f, volume_ml: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.bottleNumberField')}
              </label>
              <input
                type="number"
                min="1"
                required
                value={bottleForm.bottle_number}
                onChange={(e) =>
                  setBottleForm((f) => ({ ...f, bottle_number: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.orderNumberField')}
              </label>
              <input
                type="number"
                min="1"
                required
                value={bottleForm.order}
                onChange={(e) => setBottleForm((f) => ({ ...f, order: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.dateExpressedField')}
              </label>
              <input
                type="date"
                required
                value={bottleForm.date_expressed}
                onChange={(e) => setBottleForm((f) => ({ ...f, date_expressed: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.dateDeliveredField')}
              </label>
              <input
                type="date"
                required
                value={bottleForm.date_delivered}
                onChange={(e) => setBottleForm((f) => ({ ...f, date_delivered: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={bottleForm.variable_volume}
              onChange={(e) =>
                setBottleForm((f) => ({ ...f, variable_volume: e.target.checked }))
              }
              className="rounded border-slate-300 text-teal-700"
            />
            {t('babyDetail.varVolumeCheckbox')}
          </label>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setBottleModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t('babyDetail.saveBottleBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={useModalOpen}
        title={t('babyDetail.useModalTitle')}
        subtitle={t('babyDetail.useModalSubtitle')}
        onClose={() => setUseModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleLogUse} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('babyDetail.colBottle')} *
            </label>
            <select
              required
              value={useForm.ebm_bottle}
              onChange={(e) => setUseForm((f) => ({ ...f, ebm_bottle: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">{t('babyDetail.selectBottle')}</option>
              {bottles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.unique_number} — {b.volume_ml} mL ({t(`bottleStatus.${b.status}`)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('babyDetail.volumeFedField')}
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              required
              value={useForm.volume_used_ml}
              onChange={(e) => setUseForm((f) => ({ ...f, volume_used_ml: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('babyDetail.clinicalNotes')}
            </label>
            <textarea
              rows={2}
              value={useForm.notes}
              onChange={(e) => setUseForm((f) => ({ ...f, notes: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setUseModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t('babyDetail.recordUseSubmit')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(qrBottle)}
        title={t('babyDetail.qrLabelModalTitle')}
        onClose={() => setQrBottle(null)}
        maxWidthClass="max-w-md"
      >
        {qrBottle && (
          <div className="space-y-4 text-center">
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6">
              <p className="text-xs font-semibold tracking-wider text-teal-700 uppercase">
                {t('babyDetail.qrLabelHeader')}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">{primaryName}</p>
              <p dir={isRtl ? 'ltr' : 'rtl'} className="font-arabic text-sm text-slate-600">
                {secondaryName}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-600">MRN: {baby.mrn}</p>
              {qrBottle.qr_code_url && (
                <img
                  src={qrBottle.qr_code_url}
                  alt={`QR Code ${qrBottle.unique_number}`}
                  className="mx-auto my-4 h-48 w-48 rounded-lg border border-slate-200 p-2"
                />
              )}
              <p className="font-mono text-sm font-bold text-slate-900">
                {qrBottle.unique_number}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                #{qrBottle.bottle_number} • {qrBottle.volume_ml} mL • {qrBottle.date_expressed}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              {t('babyDetail.printLabelBtn')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
