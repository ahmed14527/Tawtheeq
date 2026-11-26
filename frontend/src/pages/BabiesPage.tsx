import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Baby as BabyIcon, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Baby, User } from '../types/api';
import { AlertBanner, EmptyState, LoadingState, Modal, StatusBadge } from '../components/UI';

const emptyBabyForm = () => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    name_en: '',
    name_ar: '',
    mrn: '',
    visit_number: '',
    passport_or_id: '',
    birth_certificate_id: '',
    date_of_birth: today,
    current_date: today,
    days_of_life: 0,
    gestational_age_at_birth: 34,
    corrected_gestational_age: 34,
    gender: 'male' as 'male' | 'female',
    birth_weight: 2100,
    parent: '' as string,
  };
};

export const BabiesPage: React.FC = () => {
  const { isAdmin, isParent } = useAuth();
  const [babies, setBabies] = useState<Baby[]>([]);
  const [parents, setParents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBaby, setEditingBaby] = useState<Baby | null>(null);
  const [form, setForm] = useState(emptyBabyForm());
  const [saving, setSaving] = useState(false);

  const loadBabies = async (q = search, g = genderFilter) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getBabies({ search: q, gender: g });
      setBabies(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load newborn registry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBabies();
    if (isAdmin) {
      void api
        .getUsers({ role: 'Parent' })
        .then(setParents)
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const openCreateModal = () => {
    setEditingBaby(null);
    setForm(emptyBabyForm());
    setModalOpen(true);
  };

  const openEditModal = (baby: Baby) => {
    setEditingBaby(baby);
    setForm({
      name_en: baby.name_en,
      name_ar: baby.name_ar,
      mrn: baby.mrn,
      visit_number: baby.visit_number,
      passport_or_id: baby.passport_or_id,
      birth_certificate_id: baby.birth_certificate_id,
      date_of_birth: baby.date_of_birth,
      current_date: baby.current_date,
      days_of_life: baby.days_of_life,
      gestational_age_at_birth: baby.gestational_age_at_birth,
      corrected_gestational_age: baby.corrected_gestational_age,
      gender: baby.gender,
      birth_weight: baby.birth_weight,
      parent: baby.parent ? String(baby.parent) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const payload: Partial<Baby> = {
        ...form,
        days_of_life: Number(form.days_of_life),
        gestational_age_at_birth: Number(form.gestational_age_at_birth),
        corrected_gestational_age: Number(form.corrected_gestational_age),
        birth_weight: Number(form.birth_weight),
        parent: form.parent ? Number(form.parent) : null,
      };
      if (editingBaby) {
        await api.updateBaby(editingBaby.id, payload);
        setSuccess(`Updated infant record ${form.name_en}.`);
      } else {
        await api.createBaby(payload);
        setSuccess(`Registered newborn ${form.name_en} (${form.mrn}).`);
      }
      setModalOpen(false);
      await loadBabies();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save infant record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (baby: Baby) => {
    if (!window.confirm(`Delete newborn record for ${baby.name_en} (${baby.mrn})? This removes linked bottles and verifications.`)) {
      return;
    }
    try {
      await api.deleteBaby(baby.id);
      setSuccess(`Deleted record ${baby.name_en}.`);
      await loadBabies();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete infant record.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Newborn Registry</h1>
          <p className="mt-1 text-sm text-slate-500">
            Bilingual NICU infant charts, biometric enrollment readiness, and EBM bottle counts.
          </p>
        </div>
        {!isParent && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Register Newborn
          </button>
        )}
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

      {/* Search & Filter */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadBabies(search, genderFilter);
        }}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by MRN, English name, Arabic name, or visit number..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by gender"
          value={genderFilter}
          onChange={(e) => {
            setGenderFilter(e.target.value);
            void loadBabies(search, e.target.value);
          }}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="">All Genders</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Search
        </button>
      </form>

      {loading ? (
        <LoadingState label="Loading newborn registry..." />
      ) : babies.length === 0 ? (
        <EmptyState
          icon={<BabyIcon className="h-6 w-6" />}
          title="No newborns found"
          description={
            isParent
              ? 'No infants are currently linked to your parent account. Contact NICU administration.'
              : 'Register a newborn to begin enrolling biometrics, EBM bottles, and two-nurse milk verifications.'
          }
          action={
            !isParent && (
              <button
                type="button"
                onClick={openCreateModal}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Register First Newborn
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {babies.map((baby) => (
            <div
              key={baby.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/babies/${baby.id}`}
                      className="text-base font-semibold text-slate-900 hover:text-teal-700"
                    >
                      {baby.name_en}
                    </Link>
                    <p dir="rtl" className="font-arabic text-sm text-slate-600">
                      {baby.name_ar}
                    </p>
                  </div>
                  <StatusBadge
                    label={baby.gender === 'male' ? 'Male' : 'Female'}
                    variant={baby.gender === 'male' ? 'teal' : 'indigo'}
                  />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-slate-400">MRN</dt>
                    <dd className="font-mono font-semibold text-slate-800">{baby.mrn}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Days of Life</dt>
                    <dd className="font-medium text-slate-800">{baby.days_of_life} days</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">GA / CGA</dt>
                    <dd className="font-medium text-slate-800">
                      {baby.gestational_age_at_birth}w / {baby.corrected_gestational_age}w
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Birth Weight</dt>
                    <dd className="font-medium text-slate-800">{baby.birth_weight} g</dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <StatusBadge
                    label={`${baby.bottles_count ?? 0} Bottles`}
                    variant="slate"
                  />
                  <StatusBadge
                    label={baby.has_mother_info ? 'Mother Linked' : 'Mother Missing'}
                    variant={baby.has_mother_info ? 'emerald' : 'amber'}
                  />
                  {(baby.pending_verifications_count ?? 0) > 0 && (
                    <StatusBadge
                      label={`${baby.pending_verifications_count} Pending Verify`}
                      variant="amber"
                    />
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                <Link
                  to={`/babies/${baby.id}`}
                  className="text-sm font-semibold text-teal-700 hover:text-teal-800"
                >
                  Open Clinical Chart →
                </Link>
                {!isParent && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(baby)}
                      aria-label={`Edit ${baby.name_en}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(baby)}
                      aria-label={`Delete ${baby.name_en}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Baby Modal */}
      <Modal
        open={modalOpen}
        title={editingBaby ? `Edit Newborn — ${editingBaby.name_en}` : 'Register Newborn'}
        subtitle="Enter NICU admission demographics and medical identifiers."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Name (English) *</label>
              <input
                required
                value={form.name_en}
                onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Name (Arabic) *</label>
              <input
                required
                dir="rtl"
                value={form.name_ar}
                onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))}
                className="font-arabic mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">MRN *</label>
              <input
                required
                value={form.mrn}
                onChange={(e) => setForm((f) => ({ ...f, mrn: e.target.value }))}
                placeholder="MRN-2026-004"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Visit Number *</label>
              <input
                required
                value={form.visit_number}
                onChange={(e) => setForm((f) => ({ ...f, visit_number: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Passport / National ID *</label>
              <input
                required
                value={form.passport_or_id}
                onChange={(e) => setForm((f) => ({ ...f, passport_or_id: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Birth Certificate ID *</label>
              <input
                required
                value={form.birth_certificate_id}
                onChange={(e) => setForm((f) => ({ ...f, birth_certificate_id: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Date of Birth *</label>
              <input
                type="date"
                required
                value={form.date_of_birth}
                onChange={(e) => setForm((f) => ({ ...f, date_of_birth: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Date *</label>
              <input
                type="date"
                required
                value={form.current_date}
                onChange={(e) => setForm((f) => ({ ...f, current_date: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Gender *</label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm((f) => ({ ...f, gender: e.target.value as 'male' | 'female' }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Birth Weight (g) *</label>
              <input
                type="number"
                step="0.1"
                min="200"
                required
                value={form.birth_weight}
                onChange={(e) => setForm((f) => ({ ...f, birth_weight: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Gestational Age at Birth (weeks) *
              </label>
              <input
                type="number"
                min="20"
                max="44"
                required
                value={form.gestational_age_at_birth}
                onChange={(e) =>
                  setForm((f) => ({ ...f, gestational_age_at_birth: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Corrected Gestational Age (weeks) *
              </label>
              <input
                type="number"
                min="20"
                max="60"
                required
                value={form.corrected_gestational_age}
                onChange={(e) =>
                  setForm((f) => ({ ...f, corrected_gestational_age: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Days of Life *</label>
              <input
                type="number"
                min="0"
                required
                value={form.days_of_life}
                onChange={(e) => setForm((f) => ({ ...f, days_of_life: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {isAdmin && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Linked Parent Portal Account (Optional)
                </label>
                <select
                  value={form.parent}
                  onChange={(e) => setForm((f) => ({ ...f, parent: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No parent account linked</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name || p.last_name
                        ? `${p.first_name} ${p.last_name} (${p.username})`
                        : p.username}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingBaby ? 'Save Changes' : 'Register Newborn'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
