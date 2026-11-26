import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, Users, XCircle } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { User } from '../types/api';
import { AlertBanner, EmptyState, LoadingState, StatusBadge } from '../components/UI';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadUsers = async (role = roleFilter, q = search) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await api.getUsers({ role, search: q });
      setUsers(rows);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNurseAction = async (nurse: User, action: 'approve' | 'reject') => {
    setBusyId(nurse.id);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.approveRejectNurse(nurse.id, action);
      setSuccess(`${nurse.username}: ${res.detail}`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update nurse approval status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Staff &amp; Nurse Approval Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Approve or revoke Nurse clinical verification privileges and audit hospital accounts.
        </p>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadUsers(roleFilter, search);
        }}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by username, name, or email..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            void loadUsers(e.target.value, search);
          }}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        >
          <option value="">All Roles</option>
          <option value="Nurse">Nurses</option>
          <option value="Parent">Parents</option>
          <option value="Admin">Admins</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      {loading ? (
        <LoadingState label="Loading hospital accounts..." />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No accounts match this filter"
          description="Try clearing the search query or role filter."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Contact</th>
                <th className="px-5 py-3">Verification Approval</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-slate-900">
                      {u.first_name || u.last_name
                        ? `${u.first_name} ${u.last_name}`.trim()
                        : u.username}
                    </p>
                    <p className="text-xs text-slate-500">
                      @{u.username} • {u.email}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge
                      label={u.role}
                      variant={
                        u.role === 'Admin' ? 'indigo' : u.role === 'Nurse' ? 'teal' : 'slate'
                      }
                    />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    <div>{u.phone || '—'}</div>
                    <div className="text-slate-400">{u.address || ''}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    {u.role === 'Nurse' ? (
                      <StatusBadge
                        label={u.is_email_approved ? 'Approved Nurse' : 'Pending Approval'}
                        variant={u.is_email_approved ? 'emerald' : 'amber'}
                      />
                    ) : (
                      <StatusBadge label="Active" variant="slate" />
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {u.role === 'Nurse' && (
                      <div className="inline-flex gap-2">
                        {!u.is_email_approved ? (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => void handleNurseAction(u, 'approve')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve Nurse
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => void handleNurseAction(u, 'reject')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Revoke
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
