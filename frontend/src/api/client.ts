import type {
  Baby,
  BabyEBMStats,
  BiometricPhoto,
  BottleQRCode,
  DashboardSummary,
  EBMBottle,
  EBMUse,
  LoginHistoryItem,
  LoginResponse,
  MilkVerification,
  MotherIDRecord,
  MotherInfo,
  PaginatedResponse,
  User,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');

const ACCESS_KEY = 'tawtheeq_access_token';
const REFRESH_KEY = 'tawtheeq_refresh_token';

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export function extractErrorMessage(data: unknown, fallback = 'Request failed.'): string {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === 'string') return record.detail;
    if (typeof record.message === 'string') return record.message;
    const parts: string[] = [];
    for (const [key, value] of Object.entries(record)) {
      if (Array.isArray(value)) {
        parts.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        parts.push(`${key}: ${value}`);
      }
    }
    if (parts.length > 0) return parts.join(' | ');
  }
  return fallback;
}

export function unwrapList<T>(data: PaginatedResponse<T> | T[]): T[] {
  if (Array.isArray(data)) return data;
  return data.results ?? [];
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/token/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) {
          clearTokens();
          return null;
        }
        const json = (await res.json()) as { access: string; refresh?: string };
        setTokens(json.access, json.refresh || refresh);
        return json.access;
      } catch {
        clearTokens();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth = false, headers: customHeaders, ...rest } = options;
  const url = path.startsWith('http') ? path : `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;

  const buildHeaders = (token: string | null): HeadersInit => {
    const h: Record<string, string> = {};
    if (!(body instanceof FormData)) {
      h['Content-Type'] = 'application/json';
    }
    if (!skipAuth && token) {
      h['Authorization'] = `Bearer ${token}`;
    }
    return { ...h, ...(customHeaders as Record<string, string> | undefined) };
  };

  const payload =
    body === undefined
      ? undefined
      : body instanceof FormData
        ? body
        : JSON.stringify(body);

  let response = await fetch(url, {
    ...rest,
    headers: buildHeaders(getAccessToken()),
    body: payload,
  });

  if (response.status === 401 && !skipAuth && getRefreshToken()) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await fetch(url, {
        ...rest,
        headers: buildHeaders(newToken),
        body: payload,
      });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(data, `Request failed with status ${response.status}`),
      response.status,
      data,
    );
  }

  return data as T;
}

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return '';
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // Auth & Profile
  login: (username: string, password: string) =>
    apiRequest<LoginResponse>('/login/', {
      method: 'POST',
      body: { username, password },
      skipAuth: true,
    }),

  register: (payload: {
    username: string;
    email: string;
    password: string;
    password2: string;
    first_name: string;
    last_name: string;
    phone?: string;
    address?: string;
    role: 'Nurse' | 'Parent';
  }) =>
    apiRequest<User>('/register/', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  logout: (refresh: string | null) =>
    apiRequest<{ detail: string }>('/logout/', {
      method: 'POST',
      body: { refresh: refresh || '' },
    }),

  getProfile: () => apiRequest<User>('/profile/'),

  updateProfile: (payload: FormData | Partial<User>) =>
    apiRequest<User>('/profile/', { method: 'PATCH', body: payload }),

  getLoginHistory: (params?: { all?: boolean; user?: number }) =>
    apiRequest<PaginatedResponse<LoginHistoryItem> | LoginHistoryItem[]>(
      `/login-history/${buildQuery(params)}`,
    ).then(unwrapList),

  // Admin Users
  getUsers: (params?: { role?: string; is_email_approved?: string; search?: string }) =>
    apiRequest<PaginatedResponse<User> | User[]>(`/users/${buildQuery(params)}`).then(unwrapList),

  updateUser: (id: number, payload: Partial<User>) =>
    apiRequest<User>(`/users/${id}/`, { method: 'PATCH', body: payload }),

  approveRejectNurse: (nurseId: number, action: 'approve' | 'reject') =>
    apiRequest<{ detail: string; nurse_id: number; is_email_approved: boolean }>(
      `/approve-reject-nurse-email/${nurseId}/`,
      { method: 'POST', body: { action } },
    ),

  // Dashboard
  getDashboardSummary: () => apiRequest<DashboardSummary>('/dashboard/summary/'),

  // Babies
  getBabies: (params?: { search?: string; gender?: string }) =>
    apiRequest<PaginatedResponse<Baby> | Baby[]>(`/babies/${buildQuery(params)}`).then(unwrapList),

  getBaby: (id: number) => apiRequest<Baby>(`/babies/${id}/`),

  createBaby: (payload: Partial<Baby>) =>
    apiRequest<Baby>('/babies/', { method: 'POST', body: payload }),

  updateBaby: (id: number, payload: Partial<Baby>) =>
    apiRequest<Baby>(`/babies/${id}/`, { method: 'PATCH', body: payload }),

  deleteBaby: (id: number) => apiRequest<void>(`/babies/${id}/`, { method: 'DELETE' }),

  // Mother Info & ID
  getMotherInfos: (babyId: number) =>
    apiRequest<PaginatedResponse<MotherInfo> | MotherInfo[]>(
      `/mother-info/${buildQuery({ baby: babyId })}`,
    ).then(unwrapList),

  createMotherInfo: (payload: Omit<MotherInfo, 'id'>) =>
    apiRequest<MotherInfo>('/mother-info/', { method: 'POST', body: payload }),

  updateMotherInfo: (id: number, payload: Partial<MotherInfo>) =>
    apiRequest<MotherInfo>(`/mother-info/${id}/`, { method: 'PATCH', body: payload }),

  getMotherIDs: (babyId: number) =>
    apiRequest<PaginatedResponse<MotherIDRecord> | MotherIDRecord[]>(
      `/mother-id/${buildQuery({ baby: babyId })}`,
    ).then(unwrapList),

  uploadMotherID: (babyId: number, file: File) => {
    const fd = new FormData();
    fd.append('baby', String(babyId));
    fd.append('id_image', file);
    return apiRequest<MotherIDRecord>('/mother-id/', { method: 'POST', body: fd });
  },

  // Biometrics
  getFacePhotos: (babyId: number) =>
    apiRequest<PaginatedResponse<BiometricPhoto> | BiometricPhoto[]>(
      `/baby-face-photos/${buildQuery({ baby: babyId })}`,
    ).then(unwrapList),

  uploadFacePhoto: (babyId: number, file: File) => {
    const fd = new FormData();
    fd.append('baby', String(babyId));
    fd.append('photo', file);
    return apiRequest<BiometricPhoto>('/baby-face-photos/', { method: 'POST', body: fd });
  },

  getFootPrints: (babyId: number) =>
    apiRequest<PaginatedResponse<BiometricPhoto> | BiometricPhoto[]>(
      `/baby-foot-prints/${buildQuery({ baby: babyId })}`,
    ).then(unwrapList),

  uploadFootPrint: (babyId: number, file: File) => {
    const fd = new FormData();
    fd.append('baby', String(babyId));
    fd.append('image', file);
    return apiRequest<BiometricPhoto>('/baby-foot-prints/', { method: 'POST', body: fd });
  },

  getRetinaPrints: (babyId: number) =>
    apiRequest<PaginatedResponse<BiometricPhoto> | BiometricPhoto[]>(
      `/baby-retina-prints/${buildQuery({ baby: babyId })}`,
    ).then(unwrapList),

  uploadRetinaPrint: (babyId: number, file: File) => {
    const fd = new FormData();
    fd.append('baby', String(babyId));
    fd.append('image', file);
    return apiRequest<BiometricPhoto>('/baby-retina-prints/', { method: 'POST', body: fd });
  },

  // EBM Bottles & QR Codes
  getBottles: (params?: { baby?: number; status?: string; search?: string }) =>
    apiRequest<PaginatedResponse<EBMBottle> | EBMBottle[]>(
      `/ebm-bottles/${buildQuery(params)}`,
    ).then(unwrapList),

  createBottle: (payload: Partial<EBMBottle> & { auto_generate_qr?: boolean }) =>
    apiRequest<EBMBottle>('/ebm-bottles/', { method: 'POST', body: payload }),

  reprintBottleQR: (bottleId: number) =>
    apiRequest<{ message: string; qr_code: BottleQRCode }>(
      `/ebm-bottles/${bottleId}/reprint-qr/`,
      { method: 'POST' },
    ),

  // EBM Uses & Stats
  getEBMUses: (params?: { ebm_bottle?: number; ebm_bottle__baby?: number }) =>
    apiRequest<PaginatedResponse<EBMUse> | EBMUse[]>(`/ebm-uses/${buildQuery(params)}`).then(
      unwrapList,
    ),

  createEBMUse: (payload: { ebm_bottle: number; volume_used_ml: number; notes?: string }) =>
    apiRequest<EBMUse>('/ebm-uses/', { method: 'POST', body: payload }),

  getBabyEBMStats: (babyId: number) =>
    apiRequest<BabyEBMStats>(`/babies/${babyId}/ebm-use-stats/`),

  // Two-Nurse Milk Verification Protocol
  getVerifications: (params?: { status?: string; baby?: number; search?: string }) =>
    apiRequest<PaginatedResponse<MilkVerification> | MilkVerification[]>(
      `/milk-verifications/${buildQuery(params)}`,
    ).then(unwrapList),

  startVerification: (payload: {
    baby_id: number;
    bottle_id?: number;
    qr_unique_number?: string;
    notes?: string;
  }) =>
    apiRequest<{
      message: string;
      verification_id: number;
      bottle_matches_baby: boolean;
      verification: MilkVerification;
    }>('/start-verification/', { method: 'POST', body: payload }),

  verifyBiometric: (
    type: 'face' | 'footprint' | 'retina',
    payload: { baby_id: number; qr_unique_number: string; verification_id?: number },
  ) =>
    apiRequest<{ message: string; matched: boolean; verification_id: number | null }>(
      `/verify-${type}-qr/`,
      { method: 'POST', body: payload },
    ),

  verifyMotherIdOrFingerprint: (payload: {
    baby_id: number;
    mother_id_provided: boolean;
    mother_fingerprint_provided: boolean;
    verification_id?: number;
  }) =>
    apiRequest<{ message: string; matched: boolean; verification_id: number | null }>(
      '/verify-mother-id-fingerprint/',
      { method: 'POST', body: payload },
    ),

  verifyWithMotherID: (payload: {
    baby_id: number;
    bottle_id: number;
    verification_id?: number;
    match_with_mother: boolean;
  }) =>
    apiRequest<{
      message: string;
      reprint_required: boolean;
      verification: MilkVerification;
    }>('/verify-with-mother-id/', { method: 'POST', body: payload }),

  nurseTwoVerify: (verificationId: number) =>
    apiRequest<{
      message: string;
      verified: boolean;
      verification: MilkVerification;
    }>(`/nurse-two-verify/${verificationId}/`, { method: 'POST' }),
};
