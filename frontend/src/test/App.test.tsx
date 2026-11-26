import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import { setTokens } from '../api/client';

function mockFetchRoutes(routes: Record<string, { status?: number; body: unknown }>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method || 'GET').toUpperCase();
    const key = `${method} ${url}`;

    const matchedKey = Object.keys(routes).find(
      (k) => key === k || url.endsWith(k.replace(/^[A-Z]+ /, '')),
    );
    const entry = matchedKey ? routes[matchedKey] : { status: 404, body: { detail: 'Not found' } };
    return new Response(JSON.stringify(entry.body), {
      status: entry.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('Tawtheeq Clinical Frontend', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('redirects unauthenticated users to the login screen and validates empty fields', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText(/Clinical Portal Sign In/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(
      await screen.findByText(/Please enter both username and password/i),
    ).toBeInTheDocument();
  });

  it('validates mismatched passwords on the registration page', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText(/Register for Tawtheeq/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Username \*/i), 'nurse_test');
    await user.type(screen.getByLabelText(/Email \*/i), 'nurse@test.local');
    await user.type(screen.getByLabelText(/^Password \*/i), 'StrongPass!123');
    await user.type(screen.getByLabelText(/Confirm Password \*/i), 'Different!123');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();
  });

  it('renders live NICU dashboard KPIs and admin approval notice for Admin users', async () => {
    setTokens('fake-access', 'fake-refresh');
    mockFetchRoutes({
      'GET /api/v1/profile/': {
        body: {
          id: 1,
          username: 'admin_tawtheeq',
          first_name: 'Tariq',
          last_name: 'Mansoor',
          email: 'admin@tawtheeq.local',
          role: 'Admin',
          is_email_approved: true,
        },
      },
      'GET /api/v1/dashboard/summary/': {
        body: {
          babies_count: 3,
          bottles_total: 4,
          bottles_stored: 3,
          verifications_pending: 1,
          verifications_verified: 1,
          verifications_failed: 1,
          total_volume_used_ml: 38,
          total_discarded_ml: 7,
          pending_nurse_approvals: 2,
          recent_verifications: [],
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText(/2 Nurse account\(s\) awaiting approval/i)).toBeInTheDocument();
    expect(screen.getByText('3 / 4')).toBeInTheDocument();
    expect(screen.getByText(/No milk verifications recorded yet/i)).toBeInTheDocument();
  });

  it('enforces dual-nurse separation in the Verification Station UI', async () => {
    setTokens('fake-access', 'fake-refresh');
    mockFetchRoutes({
      'GET /api/v1/profile/': {
        body: {
          id: 2,
          username: 'nurse_sara',
          first_name: 'Sara',
          last_name: 'Harbi',
          email: 'sara@tawtheeq.local',
          role: 'Nurse',
          is_email_approved: true,
        },
      },
      'GET /api/v1/babies/': { body: { count: 1, next: null, previous: null, results: [] } },
      'GET /api/v1/ebm-bottles/': { body: { count: 0, next: null, previous: null, results: [] } },
      'GET /api/v1/milk-verifications/': {
        body: {
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: 10,
              baby: 1,
              baby_name_en: 'Youssef Al-Qahtani',
              baby_name_ar: 'يوسف القحطاني',
              baby_mrn: 'MRN-2026-001',
              bottle: 2,
              bottle_unique_number: 'EBM-2026-001-B02',
              bottle_number: 2,
              bottle_volume_ml: 60,
              bottle_belongs_to_baby: true,
              nurse_one: 2,
              nurse_one_username: 'nurse_sara',
              nurse_one_name: 'Sara Harbi',
              nurse_two: null,
              nurse_two_username: null,
              nurse_two_name: null,
              verified: false,
              status: 'pending',
              verify_face_with_qr: true,
              verify_footprint_with_qr: false,
              verify_retina_with_qr: false,
              verify_mother_id_or_fingerprint: false,
              match_with_mother: false,
              reprint_required: false,
              failure_reason: '',
              notes: '',
              timestamp: '2026-11-26T10:00:00Z',
              verified_at: null,
            },
          ],
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/verifications']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(
      await screen.findByText(/You initiated Step 1 as Nurse 1/i),
    ).toBeInTheDocument();

    const confirmButton = screen.getByRole('button', { name: /Nurse 2 Confirm Safe to Feed/i });
    expect(confirmButton).toBeDisabled();
  });

  it('allows a second approved nurse to counter-sign a pending verification', async () => {
    const user = userEvent.setup();
    setTokens('fake-access', 'fake-refresh');

    const pendingVerification = {
      id: 11,
      baby: 1,
      baby_name_en: 'Youssef Al-Qahtani',
      baby_name_ar: 'يوسف القحطاني',
      baby_mrn: 'MRN-2026-001',
      bottle: 2,
      bottle_unique_number: 'EBM-2026-001-B02',
      bottle_number: 2,
      bottle_volume_ml: 60,
      bottle_belongs_to_baby: true,
      nurse_one: 2,
      nurse_one_username: 'nurse_sara',
      nurse_one_name: 'Sara Harbi',
      nurse_two: null,
      nurse_two_username: null,
      nurse_two_name: null,
      verified: false,
      status: 'pending',
      verify_face_with_qr: true,
      verify_footprint_with_qr: true,
      verify_retina_with_qr: false,
      verify_mother_id_or_fingerprint: true,
      match_with_mother: false,
      reprint_required: false,
      failure_reason: '',
      notes: '',
      timestamp: '2026-11-26T10:00:00Z',
      verified_at: null,
    };

    const fetchSpy = mockFetchRoutes({
      'GET /api/v1/profile/': {
        body: {
          id: 3,
          username: 'nurse_omar',
          first_name: 'Omar',
          last_name: 'Hassan',
          email: 'omar@tawtheeq.local',
          role: 'Nurse',
          is_email_approved: true,
        },
      },
      'GET /api/v1/babies/': { body: { count: 0, next: null, previous: null, results: [] } },
      'GET /api/v1/ebm-bottles/': { body: { count: 0, next: null, previous: null, results: [] } },
      'GET /api/v1/milk-verifications/': {
        body: { count: 1, next: null, previous: null, results: [pendingVerification] },
      },
      'POST /api/v1/nurse-two-verify/11/': {
        body: {
          message: 'Milk verified successfully. It is safe to feed the baby.',
          verified: true,
          verification: { ...pendingVerification, nurse_two: 3, verified: true, status: 'verified' },
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/verifications']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );

    const confirmButton = await screen.findByRole('button', {
      name: /Nurse 2 Confirm Safe to Feed/i,
    });
    expect(confirmButton).toBeEnabled();

    await user.click(confirmButton);
    await waitFor(() => {
      expect(
        screen.getByText(/Milk verified successfully. It is safe to feed the baby./i),
      ).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/nurse-two-verify/11/',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
