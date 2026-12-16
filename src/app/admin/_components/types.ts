export interface ServerRow {
  id: string;
  name: string;
  genre: string;
  description: string;
  is_official: boolean;
  is_pinned: boolean;
  pin_order: number;
  is_online: boolean;
  online_players?: string | number | null;
  show_players?: boolean;
  votes: number;
  is_verified?: boolean;
  request_ref?: string | null;
  country?: string | null;
  file_status?: string | null;
  link_status?: string | null;
  checked_at?: string | null;
  check_note?: string | null;
  banner_url?: string | null;
  code?: string | null;
  download_url?: string | null;
  website_url?: string | null;
  facebook_page_url?: string | null;
  facebook_group_url?: string | null;
  page_url?: string | null;
  group_url?: string | null;
}

export interface GiftCode {
  id: string;
  server_id: string;
  code?: string | null;
  code_string?: string | null;
  description?: string | null;
  claim_count?: number | null;
  created_at?: string;
  servers?: { name: string } | null;
}

export interface ServerReport {
  id: string;
  server_id: string;
  reason: string;
  detail?: string | null;
  created_at?: string;
  servers?: { name: string } | null;
}

export interface Stats {
  totalServers: number;
  pinned: number;
  official: number;
  totalVotes: number;
  totalCodes: number;
  pageViews: number;
}

export interface ApiResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T;
}

export type AdminApi = <T = Record<string, unknown>>(
  path: string,
  options?: RequestInit
) => Promise<ApiResponse<T>>;

export type UploadImage = (
  file: File
) => Promise<{ ok: boolean; url?: string; error?: string }>;

export type ServerFormState = {
  name: string;
  genre: string;
  description: string;
  is_online: boolean;
  is_pinned: boolean;
  pin_order: number;
  is_official: boolean;
  show_players: boolean;
  is_verified: boolean;
  country: string;
  file_status: string;
  online_players: string;
  votes: number;
  banner_url: string;
  download_url: string;
  website_url: string;
  facebook_page_url: string;
  facebook_group_url: string;
};

export const emptyServerForm: ServerFormState = {
  name: '',
  genre: 'MK',
  description: '',
  is_online: true,
  is_pinned: false,
  pin_order: 99,
  is_official: false,
  show_players: true,
  is_verified: true,
  country: '',
  file_status: 'pending',
  online_players: '',
  votes: 0,
  banner_url: '',
  download_url: '',
  website_url: '',
  facebook_page_url: '',
  facebook_group_url: '',
};

export const inputCls =
  'w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500';

export const labelCls = 'block text-zinc-400 text-xs mb-1';

// การ์ดมาตรฐานในหน้าแอดมิน
export const panelCls = 'bg-zinc-900 border border-zinc-800 rounded-2xl p-4';
