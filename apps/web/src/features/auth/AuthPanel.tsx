import { useState, type FormEvent } from 'react';
import {
  authSetupMessage,
  registerAccount,
  signInWithCode,
  supabase,
  type AccountProfile,
  type AccountRole,
} from './auth';

type AuthPanelProps = {
  onCancel: () => void;
  onAuthenticated: (profile: AccountProfile) => void;
};

export default function AuthPanel({ onCancel, onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<AccountRole>('student');
  const [code, setCode] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const normalizedCode = code.trim().toUpperCase();
    if (role === 'student' && !/^OL\d{3}$/.test(normalizedCode)) {
      setError('Сурагчийн код OL435 гэсэн жишээний дагуу OL + 3 оронтой байна.');
      return;
    }
    if (role === 'teacher' && !/^[A-Z0-9][A-Z0-9-]{3,23}$/.test(normalizedCode)) {
      setError('Багшийн код 4–24 тэмдэгт, латин үсэг, тоо эсвэл зураас байна.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        if (password.length < 10) {
          throw new Error('Нууц үг дор хаяж 10 тэмдэгт байна.');
        }
        if (password !== passwordConfirmation) {
          throw new Error('Нууц үгийн баталгаажуулалт таарахгүй байна.');
        }
        if (nickname.trim().length < 1 || nickname.trim().length > 16) {
          throw new Error('Тоглоомын нэр 1–16 тэмдэгт байна.');
        }
        if (activationCode.trim().length < 16) {
          throw new Error('Сургуулиас олгосон идэвхжүүлэх кодоо оруулна уу.');
        }
        await registerAccount({
          role,
          code: normalizedCode,
          activationCode: activationCode.trim().toUpperCase(),
          password,
          nickname: nickname.trim(),
        });
      }

      const profile = await signInWithCode(role, normalizedCode, password);
      onAuthenticated(profile);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Хүсэлтийг гүйцэтгэж чадсангүй.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <button type="button" className="back-button auth-back" onClick={onCancel}>← Нүүр рүү</button>
        <span className="step-label">OCTOLAND · АЮУЛГҮЙ НЭВТРЭЛТ</span>
        <h1>{mode === 'login' ? 'Тавтай морил!' : 'Бүртгэл үүсгэх'}</h1>
        <p className="auth-description">
          {mode === 'login'
            ? 'Сургуулиас олгосон код болон нууц үгээрээ нэвтэрнэ үү.'
            : 'Код, нууц үг болон сургуулийн нэг удаагийн идэвхжүүлэх код хэрэгтэй.'}
        </p>

        <div className="auth-mode-tabs" role="tablist" aria-label="Нэвтрэх эсвэл бүртгүүлэх">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Нэвтрэх
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => { setMode('register'); setError(''); }}
          >
            Бүртгүүлэх
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <fieldset className="auth-role-picker">
            <legend>Та хэн бэ?</legend>
            {([
              ['student', '🧑‍🎓 Сурагч'],
              ['teacher', '👩‍🏫 Багш'],
            ] as const).map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="account-role"
                  value={value}
                  checked={role === value}
                  onChange={() => { setRole(value); setError(''); }}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <label className="auth-field" htmlFor="account-code">
            {role === 'student' ? 'Сурагчийн код' : 'Багшийн код'}
            <input
              id="account-code"
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder={role === 'student' ? 'OL435' : 'Багшийн код'}
              maxLength={role === 'student' ? 5 : 24}
              autoComplete="username"
              autoCapitalize="characters"
              required
            />
          </label>

          {mode === 'register' && (
            <>
              <label className="auth-field" htmlFor="activation-code">
                Сургуулийн идэвхжүүлэх код
                <input
                  id="activation-code"
                  type="text"
                  value={activationCode}
                  onChange={(event) => setActivationCode(event.target.value.toUpperCase())}
                  placeholder="Багш/сургуулиас авсан нэг удаагийн код"
                  autoComplete="off"
                  autoCapitalize="characters"
                  required
                />
              </label>
              <label className="auth-field" htmlFor="account-nickname">
                Тоглоомын нэр
                <input
                  id="account-nickname"
                  type="text"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  minLength={1}
                  maxLength={16}
                  autoComplete="nickname"
                  required
                />
              </label>
            </>
          )}

          <label className="auth-field" htmlFor="account-password">
            Нууц үг
            <input
              id="account-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={mode === 'register' ? 10 : 1}
              maxLength={128}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
            />
          </label>

          {mode === 'register' && (
            <label className="auth-field" htmlFor="account-password-confirmation">
              Нууц үг давтах
              <input
                id="account-password-confirmation"
                type="password"
                value={passwordConfirmation}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                required
              />
            </label>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          {!supabase && <p className="auth-setup-note" role="status">{authSetupMessage} Админ тохиргоо хийгдсэний дараа бүртгэл идэвхжинэ.</p>}

          <button type="submit" className="primary-button auth-submit" disabled={busy || !supabase}>
            {busy ? 'Түр хүлээнэ үү…' : mode === 'login' ? 'Нэвтрэх →' : 'Бүртгэл үүсгэх →'}
          </button>
        </form>

        <small className="auth-demo-note">
          Код + нууц үг · Бүртгэл Supabase-д хадгалагдана · Нээлттэй чат идэвхгүй
        </small>
      </div>
    </section>
  );
}
