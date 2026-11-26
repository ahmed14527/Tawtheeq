export type UserRole = 'Admin' | 'Nurse' | 'Parent';

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  picture?: string | null;
  is_email_approved: boolean;
  is_active?: boolean;
  date_joined?: string;
  last_login?: string | null;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface LoginHistoryItem {
  id: number;
  user: number;
  username: string;
  user_role: UserRole;
  ip_address: string;
  user_agent: string;
  login_time: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Baby {
  id: number;
  name_en: string;
  name_ar: string;
  mrn: string;
  visit_number: string;
  passport_or_id: string;
  birth_certificate_id: string;
  date_of_birth: string;
  current_date: string;
  days_of_life: number;
  gestational_age_at_birth: number;
  corrected_gestational_age: number;
  gender: 'male' | 'female';
  birth_weight: number;
  parent: number | null;
  parent_username?: string | null;
  parent_full_name?: string | null;
  has_mother_info?: boolean;
  has_mother_id?: boolean;
  biometrics_count?: {
    face: number;
    footprint: number;
    retina: number;
  };
  bottles_count?: number;
  pending_verifications_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface MotherInfo {
  id: number;
  baby: number;
  baby_name_en?: string;
  baby_mrn?: string;
  name_ar: string;
  name_en: string;
  age: number;
  mother_mrn: string;
  gravida: number;
  para: number;
  abortion: number;
  delivery_date: string;
  delivery_type: 'Normal' | 'C-Section';
}

export interface MotherIDRecord {
  id: number;
  baby: number;
  baby_name_en?: string;
  baby_mrn?: string;
  id_image: string;
  scanned_at: string;
}

export interface BiometricPhoto {
  id: number;
  baby: number;
  baby_name_en?: string;
  baby_mrn?: string;
  photo?: string;
  image?: string;
  captured_at: string;
}

export interface BottleQRCode {
  id: number;
  baby: number;
  baby_name_en?: string;
  baby_mrn?: string;
  bottle_number: number;
  unique_number: string;
  qr_code_image: string;
  created_at: string;
}

export type BottleStatus = 'stored' | 'in_use' | 'consumed' | 'discarded';

export interface EBMBottle {
  id: number;
  baby: number;
  baby_name_en?: string;
  baby_name_ar?: string;
  baby_mrn?: string;
  order: number;
  date_expressed: string;
  date_delivered: string;
  bottle_number: number;
  unique_number: string;
  volume_ml: number;
  variable_volume: boolean;
  status: BottleStatus;
  expires_at?: string | null;
  notes?: string;
  created_at?: string;
  qr_code_url?: string | null;
}

export interface EBMUse {
  id: number;
  ebm_bottle: number;
  bottle_unique_number?: string;
  bottle_volume_ml?: number;
  baby_id?: number;
  baby_name_en?: string;
  baby_mrn?: string;
  volume_used_ml: number;
  discarded_volume_ml: number | null;
  recorded_by?: number | null;
  recorded_by_username?: string | null;
  used_at: string;
  notes?: string;
}

export interface BabyEBMStats {
  total_used_bottles: number;
  total_volume_used: number;
  total_milk_discards: number;
  total_discarded_volume: number;
  total_variable_ebm_bottles: number;
  total_bottles: number;
  available_bottles: number;
}

export type VerificationStatus = 'pending' | 'verified' | 'failed';

export interface MilkVerification {
  id: number;
  baby: number;
  baby_name_en: string;
  baby_name_ar: string;
  baby_mrn: string;
  bottle: number;
  bottle_unique_number: string;
  bottle_number: number;
  bottle_volume_ml: number;
  bottle_belongs_to_baby: boolean;
  nurse_one: number | null;
  nurse_one_username: string | null;
  nurse_one_name: string | null;
  nurse_two: number | null;
  nurse_two_username: string | null;
  nurse_two_name: string | null;
  verified: boolean;
  status: VerificationStatus;
  verify_face_with_qr: boolean;
  verify_footprint_with_qr: boolean;
  verify_retina_with_qr: boolean;
  verify_mother_id_or_fingerprint: boolean;
  match_with_mother: boolean;
  reprint_required: boolean;
  failure_reason: string;
  notes: string;
  timestamp: string;
  verified_at: string | null;
}

export interface DashboardSummary {
  babies_count: number;
  bottles_total: number;
  bottles_stored: number;
  verifications_pending: number;
  verifications_verified: number;
  verifications_failed: number;
  total_volume_used_ml: number;
  total_discarded_ml: number;
  pending_nurse_approvals: number;
  recent_verifications: MilkVerification[];
}
