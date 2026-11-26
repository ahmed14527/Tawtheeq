import React, { useEffect, useState } from 'react';
import { History, Save, Upload, UserCircle2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { LoginHistoryItem } from '../types/api';
import { AlertBanner, LoadingState, StatusBadge } from '../components/UI';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [history, setHistory] = useState<LoginHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone: user.phone || '',
        address: user.address || '',
      });
    }
  }, [user]);

  useEffect(() => {
    setLoadingHistory(true);
    void api
      .getLoginHistory()
      .then(setHistory)
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (pictureFile) {
        const fd = new FormData();
        fd.append('first_name', form.first_name);
        fd.append('last_name', form.last_name);
        fd.append('phone', form.phone);
        fd.append('address', form.address);
        fd.append('picture', pictureFile);
        await api.updateProfile(fd);
      } else {
        await api.updateProfile(form);
      }
      setPictureFile(null);
      await refreshUser();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profile &amp; Security</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your clinical contact details and review recent account login history.
        </p>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-4">
            {user?.picture ? (
              <img
                src={user.picture}
                alt={user.username}
                className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                <UserCircle2 className="h-9 w-9" />
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-slate-900">@{user?.username}</h2>
              <p className="text-xs text-slate-500">{user?.email}</p>
              <div className="mt-1.5 flex gap-1.5">
                <StatusBadge label={user?.role || ''} variant="teal" />
                {user?.role === 'Nurse' && (
                  <StatusBadge
                    label={user.is_email_approved ? 'Approved' : 'Pending Approval'}
                    variant={user.is_email_approved ? 'emerald' : 'amber'}
                  />
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">First Name</label>
                <input
                  value={form.first_name}
                  onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Last Name</label>
                <input
                  value={form.last_name}
                  onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department / Address
              </label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Profile Picture</label>
              <label className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                {pictureFile ? pictureFile.name : 'Choose image...'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setPictureFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
            <History className="h-4.5 w-4.5 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">Recent Login History</h2>
          </div>

          {loadingHistory ? (
            <LoadingState label="Loading login audit history..." />
          ) : history.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No login events recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Date &amp; Time</th>
                    <th className="px-5 py-3">IP Address</th>
                    <th className="px-5 py-3">Device / User Agent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-700">
                        {new Date(item.login_time).toLocaleString()}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-700">
                        {item.ip_address}
                      </td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs text-slate-500">
                        {item.user_agent || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
