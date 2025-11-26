export interface FreemiusCredentials {
  developerId: string;
  publicKey: string;
  secretKey: string;
}

export interface FreemiusPlugin {
  id: number;
  title: string;
  slug: string;
  is_affiliate_program_enabled?: boolean;
  affiliate_commission_perc?: number;
  affiliate_cookie_days?: number;
  img_url?: string;
}

export interface AffiliateSettings {
  enabled: boolean;
  commissionPercentage: number;
  cookieDays: number;
  terms: string;
}

export interface ProcessingStatus {
  pluginId: number;
  status: 'pending' | 'processing' | 'success' | 'error';
  message?: string;
}

export enum AppStep {
  CONNECT = 'CONNECT',
  SELECT_PRODUCTS = 'SELECT_PRODUCTS',
  CONFIGURE = 'CONFIGURE',
  PROCESSING = 'PROCESSING',
}