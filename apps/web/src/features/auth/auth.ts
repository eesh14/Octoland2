import { createClient } from '@supabase/supabase-js';

export type AccountRole = 'student' | 'teacher';

export type AccountProfile = {
  user_id: string;
  nickname: string;
  account_role: AccountRole;
  account_code: string;
  classroom: string | null;
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  ?? import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim();

export const supabase = supabaseUrl && supabasePublishableKey
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null;

export const authSetupMessage = 'Supabase URL болон public anon key тохируулаагүй байна.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAccountProfile(value: unknown): value is AccountProfile {
  if (!isRecord(value)) return false;
  return typeof value.user_id === 'string'
    && typeof value.nickname === 'string'
    && (value.account_role === 'student' || value.account_role === 'teacher')
    && typeof value.account_code === 'string'
    && (typeof value.classroom === 'string' || value.classroom === null);
}

function authEmail(role: AccountRole, code: string): string {
  return `octoland.${role}.${code.toLowerCase()}@accounts.invalid`;
}

export async function registerAccount(input: {
  role: AccountRole;
  code: string;
  activationCode: string;
  password: string;
  nickname: string;
}): Promise<void> {
  const apiBase = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ?? '';
  const response = await fetch(`${apiBase}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Бүртгэлийн API-д холбогдож чадсангүй. VITE_API_URL тохиргоог шалгана уу.');
  }
  const payload: unknown = await response.json();

  if (!response.ok) {
    const message = isRecord(payload) && typeof payload.error === 'string'
      ? payload.error
      : 'Бүртгэл үүсгэж чадсангүй. Дахин оролдоно уу.';
    throw new Error(message);
  }
}

export async function signInWithCode(
  role: AccountRole,
  code: string,
  password: string,
): Promise<AccountProfile> {
  if (!supabase) throw new Error(authSetupMessage);

  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: authEmail(role, code),
    password,
  });

  if (signInError || !signInData.user) {
    throw new Error('Код эсвэл нууц үг буруу байна.');
  }

  const { data, error } = await supabase
    .from('player_profiles')
    .select('user_id, nickname, account_role, account_code, classroom')
    .eq('user_id', signInData.user.id)
    .maybeSingle();

  if (error || !isAccountProfile(data)
    || data.account_role !== role
    || data.account_code.toUpperCase() !== code.toUpperCase()) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error('Could not clear the incomplete Octoland session.', signOutError);
    }
    throw new Error('Бүртгэлийн мэдээлэл олдсонгүй. Сургуулийн админтай холбогдоно уу.');
  }

  return data;
}

export async function restoreAccount(): Promise<AccountProfile | null> {
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(`Нэвтрэлтийг сэргээж чадсангүй: ${error.message}`);
  if (!data.session) return null;

  const { data: profile, error: profileError } = await supabase
    .from('player_profiles')
    .select('user_id, nickname, account_role, account_code, classroom')
    .eq('user_id', data.session.user.id)
    .maybeSingle();

  if (profileError || !isAccountProfile(profile)) {
    throw new Error('Нэвтэрсэн бүртгэлийн мэдээлэл олдсонгүй.');
  }
  return profile;
}
