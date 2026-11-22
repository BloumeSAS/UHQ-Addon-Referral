export const REF_KEY = 'uhq_ref';
export type EntryStatus = 'pending' | 'paying' | 'paid' | 'void' | 'review';

export interface PublicSettings {
  enabled: boolean; commission_percent: number; commission_fixed: number; applies_to: 'shop' | 'topup' | 'both'; min_order: number;
  hold_days: number; referee_bonus: number; allow_custom_code: boolean; max_orders_per_referral: number; panel_url: string;
}
export interface Me {
  code: string; custom: boolean; admin: boolean; wallet: boolean; currency: string; settings: PublicSettings;
  referred_by: { code: string; referrer: string; at: string } | null;
  stats: { referrals: number; orders: number; pending: number; paid: number };
  referrals: { id: string; email: string; at: string; orders: number; earned: number }[];
  entries: { id: string; type: 'commission' | 'bonus'; referee: string; amount: number; currency: string; status: EntryStatus; approve_at: string; created_at: string; paid_at: string | null; order_total: number }[];
}
export interface Entry {
  id: string; type: 'commission' | 'bonus'; referral_id: string; beneficiary_id: string; beneficiary_email: string; referrer_id: string; referee_id: string; referee_email: string;
  order_id: string; order_total: number; currency: string; amount: number; status: EntryStatus; approve_at: string; created_at: string; paid_at: string | null; note: string; flag: string | null;
}
export interface Settings {
  enabled: boolean; commission_percent: number; commission_fixed: number; applies_to: 'shop' | 'topup' | 'both'; min_order: number; max_orders_per_referral: number;
  max_total_per_referrer: number; hold_days: number; referee_bonus: number; allow_custom_code: boolean; allow_existing_customers: boolean; panel_url: string;
}
export interface Overview {
  referrers: number; referrals: number; codes: number; pending: number; paid: number; review: number; flagged: number; void: number;
  top: { email: string; code: string; referrals: number; paid: number }[]; last_sync: string | null; last_error: string | null; orders_seen: number; orders_configured: boolean; wallet_configured: boolean;
}
export interface RefRow { id: string; referrer: string; referrer_code: string; referee: string; at: string; manual: boolean; orders: number; earned: number }

export const STATUS_TONE: Record<EntryStatus, 'warn' | 'info' | 'good' | 'muted' | 'bad'> = { pending: 'warn', paying: 'info', paid: 'good', void: 'muted', review: 'bad' };
