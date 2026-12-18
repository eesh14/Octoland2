import 'dotenv/config';
import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

type AccountRole = 'student' | 'teacher';

function digest(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function failUsage(): never {
  throw new Error(
    'Usage: npm run provision-code -- student OL435 7А | npm run provision-code -- teacher TCH01',
  );
}

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseSecretKey = (
  process.env.SUPABASE_SECRET_KEY
  ?? process.env.SUPABASE_SERVICE_ROLE_KEY
)?.trim();
if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in apps/server/.env first.');
}

const [roleInput, codeInput, classroomInput, ...extra] = process.argv.slice(2);
if (extra.length > 0) failUsage();

const role: AccountRole | undefined = roleInput === 'student' || roleInput === 'teacher'
  ? roleInput
  : undefined;
const code = codeInput?.trim().toUpperCase();
const validCode = role === 'student'
  ? /^OL\d{3}$/.test(code ?? '')
  : role === 'teacher'
    ? /^[A-Z0-9][A-Z0-9-]{3,23}$/.test(code ?? '')
    : false;
const classroom = role === 'student' ? classroomInput : null;
const validClassroom = role === 'teacher'
  ? classroomInput === undefined
  : typeof classroom === 'string'
    && /^(7|8|9|10|11|12)[АБ]$/.test(classroom);

if (!role || !code || !validCode || !validClassroom) failUsage();

const activationCode = randomBytes(24).toString('hex').toUpperCase();
const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { error } = await supabase.from('account_enrollment_codes').insert({
  activation_code_hash: digest(activationCode),
  account_code_hash: digest(code),
  account_role: role,
  classroom,
});

if (error) {
  console.error('Could not provision the enrollment code. The account code may already exist.', error);
  process.exitCode = 1;
} else {
  console.info(`One-time activation code for ${role} ${code}: ${activationCode}`);
  console.info('Deliver this code privately. It cannot be retrieved after this command exits.');
}
