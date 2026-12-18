import { createHash } from 'node:crypto';
import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseSecretKey = (
  process.env.SUPABASE_SECRET_KEY
  ?? process.env.SUPABASE_SERVICE_ROLE_KEY
)?.trim();
if (Boolean(supabaseUrl) !== Boolean(supabaseSecretKey)) {
  console.error('Both SUPABASE_URL and SUPABASE_SECRET_KEY are required to enable account registration.');
}
const admin = supabaseUrl && supabaseSecretKey
  ? createClient(supabaseUrl, supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  : null;

export const authConfigured = admin !== null;
export const authRouter = Router();

type AccountRole = 'student' | 'teacher';
type EnrollmentClaim = { classroom: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function digest(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function authEmail(role: AccountRole, code: string): string {
  return `octoland.${role}.${code.toLowerCase()}@accounts.invalid`;
}

const registrationAttempts = new Map<string, { count: number; expiresAt: number }>();
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 200;

function checkRegistrationLimit(ip: string, now: number): boolean {
  if (registrationAttempts.size >= 10_000 && !registrationAttempts.has(ip)) {
    for (const [knownIp, attempt] of registrationAttempts) {
      if (attempt.expiresAt <= now) registrationAttempts.delete(knownIp);
    }
    if (registrationAttempts.size >= 10_000) return false;
  }

  const current = registrationAttempts.get(ip);
  if (!current || current.expiresAt <= now) {
    registrationAttempts.set(ip, { count: 1, expiresAt: now + ATTEMPT_WINDOW_MS });
    return true;
  }
  if (current.count >= MAX_ATTEMPTS) return false;
  current.count += 1;
  return true;
}

authRouter.post('/register', async (request, response) => {
  if (!admin) {
    response.status(503).json({ error: 'Бүртгэлийн сервер тохируулагдаагүй байна.' });
    return;
  }

  const ip = request.ip ?? 'unknown';
  if (!checkRegistrationLimit(ip, Date.now())) {
    response.status(429).json({ error: 'Хэт олон оролдлого хийлээ. 15 минутын дараа дахин оролдоно уу.' });
    return;
  }

  const body: unknown = request.body;
  if (!isRecord(body)
    || (body.role !== 'student' && body.role !== 'teacher')
    || typeof body.code !== 'string'
    || typeof body.activationCode !== 'string'
    || typeof body.password !== 'string'
    || typeof body.nickname !== 'string') {
    response.status(400).json({ error: 'Бүртгэлийн мэдээлэл дутуу эсвэл буруу байна.' });
    return;
  }

  const role: AccountRole = body.role;
  const code = body.code.trim().toUpperCase();
  const activationCode = body.activationCode.trim().toUpperCase();
  const password = body.password;
  const nickname = body.nickname.trim();
  const validCode = role === 'student'
    ? /^OL\d{3}$/.test(code)
    : /^[A-Z0-9][A-Z0-9-]{3,23}$/.test(code);

  if (!validCode || activationCode.length < 16 || activationCode.length > 128
    || password.length < 10 || password.length > 128
    || nickname.length < 1 || nickname.length > 16) {
    response.status(400).json({ error: 'Код, нэр эсвэл нууц үгийн шаардлагыг шалгана уу.' });
    return;
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: authEmail(role, code),
    password,
    email_confirm: true,
    app_metadata: { role, account_code: code },
    user_metadata: { nickname },
  });

  if (createError || !created.user) {
    if (createError) console.error('Failed to create an Octoland auth user.', createError);
    response.status(409).json({ error: 'Энэ кодоор бүртгэл үүссэн эсвэл бүртгэл хийх боломжгүй байна.' });
    return;
  }

  const userId = created.user.id;
  const { data: claimData, error: claimError } = await admin.rpc('claim_account_enrollment_code', {
    p_activation_code_hash: digest(activationCode),
    p_account_code_hash: digest(code),
    p_account_role: role,
    p_user_id: userId,
  });

  if (claimError) {
    console.error('Could not validate an Octoland enrollment code.', claimError);
    const { error: releaseError } = await admin.rpc('release_account_enrollment_code', {
      p_user_id: userId,
    });
    if (releaseError) console.error('Could not release a possibly claimed Octoland enrollment code.', releaseError);
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) console.error('Could not remove an unclaimed Octoland user.', deleteError);
    response.status(503).json({ error: 'Идэвхжүүлэх кодыг шалгаж чадсангүй. Дараа дахин оролдоно уу.' });
    return;
  }

  const claim: EnrollmentClaim | undefined = Array.isArray(claimData)
    ? claimData.find((item: unknown): item is EnrollmentClaim =>
      isRecord(item) && (typeof item.classroom === 'string' || item.classroom === null))
    : undefined;

  if (!claim) {
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) console.error('Could not remove an Octoland user with an invalid enrollment code.', deleteError);
    response.status(400).json({ error: 'Код эсвэл нэг удаагийн идэвхжүүлэх код хүчингүй, ашиглагдсан байна.' });
    return;
  }

  const { error: profileError } = await admin.from('player_profiles').insert({
    user_id: userId,
    nickname,
    account_role: role,
    account_code: code,
    classroom: role === 'student' ? claim.classroom : null,
  });

  if (profileError) {
    console.error('Could not create an Octoland player profile.', profileError);
    const { error: releaseError } = await admin.rpc('release_account_enrollment_code', {
      p_user_id: userId,
    });
    if (releaseError) console.error('Could not release an Octoland enrollment code.', releaseError);
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) console.error('Could not remove an Octoland user without a profile.', deleteError);
    response.status(503).json({ error: 'Бүртгэлийн мэдээллийг хадгалж чадсангүй. Дараа дахин оролдоно уу.' });
    return;
  }

  response.status(201).json({ status: 'created' });
});
