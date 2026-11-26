import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Plus, Printer, QrCode, RefreshCw, Search } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { Baby, EBMBottle } from '../types/api';
import { AlertBanner, EmptyState, LoadingState, Modal, StatusBadge } from '../components/UI';

export const EBMInventoryPage: React.FC = () => {
  const { isParent } = useAuth();
  const { t, isRtl } = useLanguage();
  const [bottles, setBottles] = useState<EBMBottle[]>([]);
  const [babies, setBabies] = useState<Baby[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [qrBottle, setQrBottle] = useState<EBMBottle | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    baby: '',
    order: 1,
    bottle_number: 1,
    unique_number: '',
    volume_ml: 45,
    date_expressed: today,
    date_delivered: today,
    variable_volume: false,
  });

  const loadData = async (q = search, st = statusFilter) => {
    setLoading(true);
    setError(null);
    try {
      const [bRows, babyRows] = await Promise.all([
        api.getBottles({ search: q, status: st }),
        api.getBabies(),
      ]);
      setBottles(bRows);
      setBabies(babyRows);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('inventory.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createBottle({
        baby: Number(form.baby),
        order: Number(form.order),
        bottle_number: Number(form.bottle_number),
        unique_number: form.unique_number.trim(),
        volume_ml: Number(form.volume_ml),
        date_expressed: form.date_expressed,
        date_delivered: form.date_delivered,
        variable_volume: form.variable_volume,
        auto_generate_qr: true,
      });
      setCreateOpen(false);
      setSuccess(t('babyDetail.createdBottleMsg'));
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('inventory.loadError'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('inventory.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('inventory.subtitle')}</p>
        </div>
        {!isParent && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            {t('inventory.addBtn')}
          </button>
        )}
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadData(search, statusFilter);
        }}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 start-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('inventory.searchPlaceholder')}
            className="w-full rounded-xl border border-slate-300 py-2 pe-3 ps-10 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <select
          aria-label={t('inventory.allStatuses')}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void loadData(search, e.target.value);
          }}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        >
          <option value="">{t('inventory.allStatuses')}</option>
          <option value="stored">{t('bottleStatus.stored')}</option>
          <option value="in_use">{t('bottleStatus.in_use')}</option>
          <option value="consumed">{t('bottleStatus.consumed')}</option>
          <option value="discarded">{t('bottleStatus.discarded')}</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          {t('common.filter')}
        </button>
      </form>

      {loading ? (
        <LoadingState label={t('inventory.loading')} />
      ) : bottles.length === 0 ? (
        <EmptyState
          icon={<Droplets className="h-6 w-6" />}
          title={t('inventory.emptyTitle')}
          description={t('inventory.emptyDesc')}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3 text-start">{t('inventory.colUniqueQr')}</th>
                <th className="px-5 py-3 text-start">{t('dashboard.colInfant')}</th>
                <th className="px-5 py-3 text-start">{t('inventory.colVolume')}</th>
                <th className="px-5 py-3 text-start">{t('inventory.colDates')}</th>
                <th className="px-5 py-3 text-start">{t('common.status')}</th>
                <th className="px-5 py-3 text-end">{t('inventory.colQrLabel')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bottles.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                    {b.unique_number}
                    <div className="font-sans text-[11px] font-normal text-slate-400">
                      #{b.bottle_number} • #{b.order}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/babies/${b.baby}`}
                      className="font-medium text-slate-900 hover:text-teal-700"
                    >
                      {isRtl ? b.baby_name_ar || b.baby_name_en : b.baby_name_en}
                    </Link>
                    <div className="text-xs text-slate-500">{b.baby_mrn}</div>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-800">
                    {b.volume_ml} mL
                    {b.variable_volume && (
                      <span className="ms-1.5 text-xs font-normal text-teal-700">
                        {t('babyDetail.variableVolume')}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    <div>{b.date_expressed}</div>
                    <div>{b.date_delivered}</div>
                  </td>
                  <td className="px-5 py-3.5">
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
                  </td>
                  <td className="px-5 py-3.5 text-end">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQrBottle(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        QR
                      </button>
                      {!isParent && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.reprintBottleQR(b.id);
                            setSuccess(t('babyDetail.reprintedQrMsg', { code: b.unique_number }));
                            await loadData();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {t('inventory.reprint')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={createOpen}
        title={t('inventory.modalTitle')}
        subtitle={t('babyDetail.bottleModalSubtitle')}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('inventory.newbornField')}
            </label>
            <select
              required
              value={form.baby}
              onChange={(e) => setForm((f) => ({ ...f, baby: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">{t('inventory.selectInfant')}</option>
              {babies.map((baby) => (
                <option key={baby.id} value={baby.id}>
                  {isRtl ? baby.name_ar : baby.name_en} ({baby.mrn})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('babyDetail.uniqueQrField')}
              </label>
              <input
                required
                placeholder="EBM-2026-001-B03"
                value={form.unique_number}
                onChange={(e) => setForm((f) => ({ ...f, unique_number: e.target.value }))}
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
                value={form.volume_ml}
                onChange={(e) => setForm((f) => ({ ...f, volume_ml: Number(e.target.value) }))}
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
                value={form.bottle_number}
                onChange={(e) => setForm((f) => ({ ...f, bottle_number: Number(e.target.value) }))}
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
                value={form.order}
                onChange={(e) => setForm((f) => ({ ...f, order: Number(e.target.value) }))}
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
                value={form.date_expressed}
                onChange={(e) => setForm((f) => ({ ...f, date_expressed: e.target.value }))}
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
                value={form.date_delivered}
                onChange={(e) => setForm((f) => ({ ...f, date_delivered: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.variable_volume}
              onChange={(e) => setForm((f) => ({ ...f, variable_volume: e.target.checked }))}
              className="rounded border-slate-300 text-teal-700"
            />
            {t('babyDetail.varVolumeCheckbox')}
          </label>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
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
        open={Boolean(qrBottle)}
        title={t('babyDetail.qrLabelModalTitle')}
        onClose={() => setQrBottle(null)}
        maxWidthClass="max-w-md"
      >
        {qrBottle && (
          <div className="space-y-4 text-center">
            <div className="rounded-2xl border-2 border-dashed border-slate-300 p-6">
              <p className="text-xs font-semibold text-teal-700 uppercase">
                {t('babyDetail.qrLabelHeader')}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {isRtl ? qrBottle.baby_name_ar || qrBottle.baby_name_en : qrBottle.baby_name_en}
              </p>
              <p className="font-mono text-xs text-slate-500">MRN: {qrBottle.baby_mrn}</p>
              {qrBottle.qr_code_url && (
                <img
                  src={qrBottle.qr_code_url}
                  alt={`QR ${qrBottle.unique_number}`}
                  className="mx-auto my-4 h-48 w-48 rounded-lg border border-slate-200 p-2"
                />
              )}
              <p className="font-mono text-sm font-bold">{qrBottle.unique_number}</p>
              <p className="mt-1 text-xs text-slate-500">{qrBottle.volume_ml} mL</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              {t('inventory.printLabel')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
