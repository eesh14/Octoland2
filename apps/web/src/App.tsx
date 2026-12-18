import { useEffect, useState, type FormEvent } from 'react';
import { useApiStatus } from './features/api-status/useApiStatus';
import SchoolScene from './features/school/SchoolScene';
import KawaiiSchoolWorld, { SCHOOL_CLASSES } from './features/school/KawaiiSchoolWorld';
import './App.css';

type Screen = 'auth' | 'welcome' | 'classes' | 'school';
type SchoolTab = 'overview' | 'tasks' | 'friends';
type Quest = {
  id: string;
  title: string;
  description: string;
  icon: string;
  subject: string;
  exp: number;
  steps: string[];
};
type ChatMessage = {
  id: number;
  text: string;
  recipients: string[];
  time: string;
};

type AccountRole = 'student' | 'teacher';
type LocalAccount = {
  id: string;
  role: AccountRole;
  name: string;
  identifier: string;
  passwordHash: string;
  className: string;
};

const ACCOUNT_KEY = 'octoland-accounts';
const SESSION_KEY = 'octoland-session';

function readAccounts(): LocalAccount[] {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? '[]') as LocalAccount[];
  } catch {
    return [];
  }
}

async function hashPassword(password: string) {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

const quests: Quest[] = [
  {
    id: 'library',
    title: 'Номын сангийн эрэл',
    description: 'Номын сангийн тавиуруудыг зөв ангилахад туслаарай.',
    icon: '📚',
    subject: 'Унших',
    exp: 30,
    steps: ['Номын сан руу очих', 'Номын 3 төрлийг ангилах', 'Багшид ажлаа үзүүлэх'],
  },
  {
    id: 'garden',
    title: 'Сургуулийн цэцэрлэг',
    description: 'Ургамлуудыг усалж, цэцэрлэгээ өнгөлөг болгоорой.',
    icon: '🌱',
    subject: 'Байгаль',
    exp: 25,
    steps: ['Усны сав авах', '3 ургамал услах', 'Цэцэрлэгээ цэвэрлэх'],
  },
  {
    id: 'math',
    title: 'Тооны нууц',
    description: 'Өдөр тутмын тооны бодлогыг багштай хамт тайлаарай.',
    icon: '🧩',
    subject: 'Математик',
    exp: 20,
    steps: ['Самбарын бодлогыг унших', 'Бодлогоо бодох', 'Хариугаа шалгах'],
  },
];

const classmates = [
  { name: 'Номин', avatar: '🦊', status: 'Цэцэрлэгт тоглож байна' },
  { name: 'Тэмүүлэн', avatar: '🐼', status: 'Номын санд байна' },
  { name: 'Сондор', avatar: '🐰', status: 'Сургуульд байна' },
];
const avatarOptions = ['🦊', '🐼', '🐰', '🐸', '🐱', '🐻'];

export default function App() {
  const apiState = useApiStatus();
  const [screen, setScreen] = useState<Screen>('welcome');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authRole, setAuthRole] = useState<AccountRole>('student');
  const [authName, setAuthName] = useState('');
  const [authIdentifier, setAuthIdentifier] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authClass, setAuthClass] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<LocalAccount | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as LocalAccount | null;
    } catch {
      return null;
    }
  });
  const [tab, setTab] = useState<SchoolTab>('overview');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [xp, setXp] = useState(() => Number(localStorage.getItem('octoland-xp')) || 120);
  const [coins, setCoins] = useState(() => Number(localStorage.getItem('octoland-coins')) || 2420);
  const [hearts] = useState(() => Number(localStorage.getItem('octoland-hearts')) || 120);
  const [energy] = useState(() => Number(localStorage.getItem('octoland-energy')) || 80);
  const [activeQuest, setActiveQuest] = useState<Quest | null>(null);
  const [pendingGroupQuest, setPendingGroupQuest] = useState<Quest | null>(null);
  const [questMode, setQuestMode] = useState<'solo' | 'friends'>('solo');
  const [step, setStep] = useState(0);
  const [completedQuests, setCompletedQuests] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('octoland-completed') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [chatText, setChatText] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    localStorage.setItem('octoland-xp', String(xp));
    localStorage.setItem('octoland-coins', String(coins));
  }, [xp, coins]);

  useEffect(() => {
    localStorage.setItem('octoland-hearts', String(hearts));
    localStorage.setItem('octoland-energy', String(energy));
  }, [hearts, energy]);

  useEffect(() => {
    localStorage.setItem('octoland-completed', JSON.stringify(completedQuests));
  }, [completedQuests]);

  const apiLabel = {
    checking: 'Холболт шалгаж байна',
    online: 'API ажиллаж байна',
    offline: 'Demo горим',
  }[apiState];

  function startQuest(quest: Quest, mode: 'solo' | 'friends') {
    setActiveQuest(quest);
    setPendingGroupQuest(null);
    setQuestMode(mode);
    setStep(0);
    setNotice('');
  }

  function advanceQuest() {
    if (!activeQuest) return;
    if (step + 1 < activeQuest.steps.length) {
      setStep((current) => current + 1);
      return;
    }

    if (!completedQuests.includes(activeQuest.id)) {
      setXp((current) => current + activeQuest.exp);
      setCoins((current) => current + activeQuest.exp * 2);
      setCompletedQuests((current) => [...current, activeQuest.id]);
    }
    setNotice(`${activeQuest.title} амжилттай! +${activeQuest.exp} EXP · +${activeQuest.exp * 2} монго`);
    setActiveQuest(null);
    setTab('tasks');
  }

  function openAuth(mode: 'login' | 'signup') {
    setAuthMode(mode);
    setAuthError('');
    setAuthPassword('');
    setScreen('auth');
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    setCurrentAccount(null);
    setScreen('welcome');
    setSelectedClass('');
    setSelectedAvatar('');
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError('');

    const name = authName.trim();
    const identifier = authRole === 'student'
      ? authIdentifier.trim().toUpperCase()
      : authIdentifier.trim().toLowerCase();

    if (authRole === 'student' && !/^OL\d{3}$/.test(identifier)) {
      setAuthError('Сурагчийн код OL435 хэлбэртэй байх ёстой.');
      return;
    }
    if (!identifier) {
      setAuthError(authRole === 'student' ? 'Сурагчийн кодоо оруулна уу.' : 'Багшийн нэр/имэйлээ оруулна уу.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('Нууц үг дор хаяж 6 тэмдэгт байх ёстой.');
      return;
    }

    setAuthLoading(true);
    try {
      const accounts = readAccounts();
      const passwordHash = await hashPassword(authPassword);

      if (authMode === 'signup') {
        if (name.length < 2) {
          setAuthError('Нэрээ бичнэ үү.');
          setAuthLoading(false);
          return;
        }
        if (authRole === 'student' && !authClass) {
          setAuthError('Сурагчийн ангиа сонгоно уу.');
          setAuthLoading(false);
          return;
        }
        if (accounts.some((account) => account.identifier === identifier && account.role === authRole)) {
          setAuthError(authRole === 'student' ? 'Энэ сурагчийн код бүртгэлтэй байна.' : 'Энэ багшийн бүртгэл аль хэдийн байна.');
          setAuthLoading(false);
          return;
        }

        const account: LocalAccount = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          role: authRole,
          name,
          identifier,
          passwordHash,
          className: authRole === 'student' ? authClass : 'Багш',
        };
        localStorage.setItem(ACCOUNT_KEY, JSON.stringify([...accounts, account]));
        localStorage.setItem(SESSION_KEY, JSON.stringify(account));
        setCurrentAccount(account);
        if (authRole === 'student') {
          setSelectedClass(authClass);
          setScreen('classes');
        } else {
          setScreen('welcome');
        }
      } else {
        const account = accounts.find((item) => item.identifier === identifier && item.role === authRole);
        if (!account || account.passwordHash !== passwordHash) {
          setAuthError('Код/нэр эсвэл нууц үг буруу байна.');
          setAuthLoading(false);
          return;
        }
        localStorage.setItem(SESSION_KEY, JSON.stringify(account));
        setCurrentAccount(account);
        if (account.role === 'student') {
          setSelectedClass(account.className);
          setScreen('classes');
        } else {
          setScreen('welcome');
        }
      }
    } catch {
      setAuthError('Бүртгэлийн үйлдэл амжилтгүй боллоо.');
    } finally {
      setAuthLoading(false);
    }
  }

  function toggleFriend(name: string) {
    setSelectedFriends((current) =>
      current.includes(name)
        ? current.filter((friend) => friend !== name)
        : [...current, name],
    );
  }

  function sendChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = chatText.trim();
    if (!text || selectedFriends.length === 0) return;

    setChatMessages((current) => [
      ...current,
      {
        id: current.length + 1,
        text,
        recipients: [...selectedFriends],
        time: new Intl.DateTimeFormat('mn-MN', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date()),
      },
    ]);
    setChatText('');
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="/"
          aria-label="Octoland нүүр"
          onClick={(event) => {
            event.preventDefault();
            setScreen('welcome');
            setActiveQuest(null);
            setPendingGroupQuest(null);
          }}
        >
          <span className="brand-mark">O</span>
          <span>octoland</span>
        </a>
        <div className="topbar-right">
          <span className={`service-status service-status--${apiState}`}>
            <span className="status-dot" />
            {apiLabel}
          </span>
          {currentAccount ? (
            <div className="account-menu">
              <span><small>{currentAccount.role === 'student' ? 'Сурагч' : 'Багш'}</small><strong>{currentAccount.name}</strong></span>
              <button type="button" onClick={logout}>Гарах</button>
            </div>
          ) : (
            <button type="button" className="light-button auth-top-button" onClick={() => openAuth('login')}>Нэвтрэх</button>
          )}
          {screen === 'school' && (
            <div className="game-hud" aria-label="Тоглогчийн төлөв">
              <span className="hud-item hud-item--avatar"><span className="player-avatar">{selectedAvatar}</span><small>Lv. {Math.floor(xp / 100) + 1}</small></span>
              <span className="hud-item hud-item--health"><b>♥</b><strong>{hearts}</strong><small>/ 120</small></span>
              <span className="hud-item hud-item--energy"><b>ϟ</b><strong>{energy}</strong><small>/ 80</small></span>
              <span className="hud-item hud-item--coins"><b>●</b><strong>{coins.toLocaleString('mn-MN')}</strong></span>
              <span className="hud-item hud-item--xp"><b>✦</b><strong>{xp}</strong><small>EXP</small></span>
            </div>
          )}
        </div>
      </header>

      {screen === 'auth' && (
        <section className="auth-page">
          <div className="auth-card">
            <button type="button" className="back-button" onClick={() => setScreen('welcome')}>← Буцах</button>
            <span className="eyebrow">Octoland бүртгэл · Demo</span>
            <h1>{authMode === 'login' ? 'Нэвтрэх' : 'Бүртгэл үүсгэх'}</h1>
            <p className="auth-description">
              Сурагч сурагчийн кодоор, багш өөрийн хаяг/нэрээр нэвтэрнэ.
            </p>

            <div className="auth-mode-tabs" role="tablist" aria-label="Бүртгэлийн горим">
              <button type="button" className={authMode === 'login' ? 'active' : ''} onClick={() => { setAuthMode('login'); setAuthError(''); }}>Нэвтрэх</button>
              <button type="button" className={authMode === 'signup' ? 'active' : ''} onClick={() => { setAuthMode('signup'); setAuthError(''); }}>Бүртгүүлэх</button>
            </div>

            <form className="auth-form" onSubmit={submitAuth}>
              <fieldset className="auth-role-picker">
                <legend>Хэн вэ?</legend>
                <label>
                  <input type="radio" name="role" checked={authRole === 'student'} onChange={() => { setAuthRole('student'); setAuthError(''); }} />
                  <span>🧑‍🎓 Сурагч</span>
                </label>
                <label>
                  <input type="radio" name="role" checked={authRole === 'teacher'} onChange={() => { setAuthRole('teacher'); setAuthError(''); }} />
                  <span>👩‍🏫 Багш</span>
                </label>
              </fieldset>

              {authMode === 'signup' && (
                <label className="auth-field">
                  <span>{authRole === 'student' ? 'Сурагчийн нэр' : 'Багшийн нэр'}</span>
                  <input value={authName} maxLength={40} placeholder={authRole === 'student' ? 'Жишээ: Номин' : 'Жишээ: Д. Энхтуяа'} onChange={(event) => setAuthName(event.target.value)} />
                </label>
              )}

              <label className="auth-field">
                <span>{authRole === 'student' ? 'Сурагчийн код' : 'Багшийн нэр / имэйл'}</span>
                <input
                  value={authIdentifier}
                  maxLength={authRole === 'student' ? 5 : 80}
                  placeholder={authRole === 'student' ? 'OL435' : 'teacher@school.mn'}
                  autoCapitalize="characters"
                  onChange={(event) => setAuthIdentifier(event.target.value)}
                />
              </label>

              {authMode === 'signup' && authRole === 'student' && (
                <label className="auth-field">
                  <span>Анги</span>
                  <select value={authClass} onChange={(event) => setAuthClass(event.target.value)}>
                    <option value="">Ангиа сонгоно уу</option>
                    {SCHOOL_CLASSES.map((className) => <option key={className} value={className}>{className}-р анги</option>)}
                  </select>
                </label>
              )}

              <label className="auth-field">
                <span>Нууц үг</span>
                <input type="password" value={authPassword} minLength={6} maxLength={64} placeholder="Дор хаяж 6 тэмдэгт" onChange={(event) => setAuthPassword(event.target.value)} />
              </label>

              {authError && <div className="auth-error" role="alert">{authError}</div>}

              <button type="submit" className="primary-button auth-submit" disabled={authLoading}>
                {authLoading ? 'Уншиж байна...' : authMode === 'login' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
                <span aria-hidden="true">→</span>
              </button>
            </form>
            <small className="auth-demo-note">Энэ demo бүртгэл хөтчийн энэ төхөөрөмжид хадгалагдана. Жинхэнэ Supabase холболтгүй.</small>
          </div>
        </section>
      )}

      {screen === 'welcome' && (
        <section className="welcome-layout">
          <div className="welcome-copy">
            <span className="eyebrow">СУРГУУЛИЙН ЕРТӨНЦ · ТОГЛОЖ СУРЪЯ</span>
            <h1>Сургуульдаа ирлээ.<br /><span>Адал явдал эхэллээ!</span></h1>
            <p>
              Сургуулийн байраар явж, өөрийн ангиа олж, шинэ зүйл сурч,
              даалгавраа гүйцэтгэн EXP цуглуулаарай.
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => currentAccount ? setScreen('classes') : openAuth('login')}
            >
              Сургуульд орох <span aria-hidden="true">→</span>
            </button>
            <div className="feature-list" aria-label="Тоглоомын онцлог">
              <span>✦ 12–18 насанд тохирсон ангиуд</span>
              <span>✦ Шат, коридортой pixel-art байр</span>
              <span>✦ Ангидаа хүрч даалгавар ав</span>
            </div>
            <div className="safety-note">
              <span aria-hidden="true">🛡️</span>
              <span><strong>Аюулгүй тоглох зарчим</strong><small>Нээлттэй чат болон бодит олон тоглогчийн холболт одоогоор идэвхгүй.</small></span>
            </div>
          </div>
          <div className="welcome-scene">
            <div className="scene-label">
              <span className="scene-label-icon">✿</span>
              <span><strong>Octolearn School</strong><small>Өөрийн сургуулийн ертөнц</small></span>
            </div>
            <SchoolScene />
            <div className="scene-caption"><span>🏫</span> Сургуульдаа тавтай морил!</div>
          </div>
        </section>
      )}

      {screen === 'classes' && (
        <section className="selection-page">
          <button type="button" className="back-button" onClick={() => setScreen('welcome')}>← Буцах</button>
          <div className="selection-heading">
            <span className="step-label">АЛХАМ 1 · ӨӨРИЙН АНГИ</span>
            <h1>Аль ангид орох вэ?</h1>
            <p>12–18 насны сурагчдад зориулсан ангиа сонгоод, дүрээ удирдан сургуулийнхаа байраар яваарай.</p>
          </div>
          <div className="class-grid">
            {SCHOOL_CLASSES.map((className, index) => (
              <button
                type="button"
                key={className}
                className={`class-card ${selectedClass === className ? 'class-card--selected' : ''}`}
                aria-pressed={selectedClass === className}
                onClick={() => setSelectedClass(className)}
              >
                <span className={`class-illustration class-illustration--${index % 3}`}>
                  {['🌤️', '🌱', '🌈'][index % 3]}
                </span>
                <span><strong>{className} анги</strong><small>{Math.floor(index / 4) + 1}-р давхар · өөрийн анги</small></span>
                <span className="class-check">{selectedClass === className ? '✓' : '→'}</span>
              </button>
            ))}
          </div>
          <div className="avatar-picker">
            <div>
              <span className="step-label">АЛХАМ 2 · ӨӨРИЙН ДҮР</span>
              <p>Сургуульд ямар дүрээрээ орох вэ?</p>
            </div>
            <div className="avatar-options" role="group" aria-label="Өөрийн дүр сонгох">
              {avatarOptions.map((avatar) => (
                <button
                  type="button"
                  key={avatar}
                  className={`avatar-option ${selectedAvatar === avatar ? 'avatar-option--selected' : ''}`}
                  aria-label={`${avatar} дүр сонгох`}
                  aria-pressed={selectedAvatar === avatar}
                  onClick={() => setSelectedAvatar(avatar)}
                >
                  {avatar}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="primary-button enter-button"
            disabled={!selectedClass || !selectedAvatar}
            onClick={() => {
              setScreen('school');
              setTab('overview');
            }}
          >
            {!selectedClass || !selectedAvatar ? 'Ангиа болон дүрээ сонгоно уу' : `${selectedClass} ангид орох`}
            <span aria-hidden="true">→</span>
          </button>
        </section>
      )}

      {screen === 'school' && (
        <section className="school-page">
          <div className="school-heading">
            <div>
              <span className="step-label">ӨНӨӨДРИЙН АДАЛ ЯВДАЛ</span>
              <h1>{activeQuest ? 'Даалгавраа гүйцэтгэе' : `${selectedClass} ангийн ертөнц`}</h1>
            </div>
            <span className="class-badge">🏫 {selectedClass} анги</span>
          </div>
          <nav className="school-nav" aria-label="Сургуулийн цэс">
            {([
              ['overview', '🗺️', 'Байр'],
              ['tasks', '📋', 'Даалгавар'],
              ['friends', '👋', 'Ангиныхан'],
            ] as const).map(([id, icon, label]) => (
              <button
                type="button"
                key={id}
                className={`nav-item ${tab === id ? 'nav-item--active' : ''}`}
                onClick={() => {
                  setTab(id);
                  setActiveQuest(null);
                  setNotice('');
                  if (id !== 'friends') setPendingGroupQuest(null);
                }}
              >
                <span>{icon}</span>{label}
                {id === 'tasks' && <i>{quests.length - completedQuests.length}</i>}
              </button>
            ))}
          </nav>

          {activeQuest ? (
            <section className="quest-room">
              <div className="quest-room-top">
                <button
                  type="button"
                  className="back-button"
                  onClick={() => {
                    setActiveQuest(null);
                    setPendingGroupQuest(null);
                    setTab('tasks');
                  }}
                >
                  ← Даалгаврууд
                </button>
                <span className="mode-chip">{questMode === 'solo' ? '🧑‍🎓 Ганцаараа' : `👫 ${selectedFriends.length || 1} найзтайгаа`}</span>
              </div>
              <div className="quest-panel">
                <span className="quest-big-icon">{activeQuest.icon}</span>
                <span className="step-label">{activeQuest.subject} · +{activeQuest.exp} EXP</span>
                <h2>{activeQuest.title}</h2>
                <p>{activeQuest.description}</p>
                <div className="quest-progress" aria-label={`Алхам ${step + 1}, нийт ${activeQuest.steps.length}`}>
                  {activeQuest.steps.map((item, index) => (
                    <div className={`quest-step ${index < step ? 'quest-step--done' : ''} ${index === step ? 'quest-step--current' : ''}`} key={item}>
                      <span>{index < step ? '✓' : index + 1}</span><strong>{item}</strong>
                    </div>
                  ))}
                </div>
                <button type="button" className="primary-button" onClick={advanceQuest}>
                  {step + 1 === activeQuest.steps.length ? 'Даалгавар дуусгах' : 'Алхам дуусгах'}
                  <span aria-hidden="true">→</span>
                </button>
                <small className="demo-hint">Энэ бол тоглож үзэх demo алхам.</small>
              </div>
            </section>
          ) : tab === 'overview' ? (
            <KawaiiSchoolWorld avatar={selectedAvatar} className={selectedClass} />
          ) : tab === 'tasks' ? (
            <section className="tasks-section">
              <div className="section-intro">
                <div><span className="step-label">БАГШИЙН ДААЛГАВАР</span><h2>Сурах зүйлсээ сонгоорой</h2></div>
                <span className="teacher-badge">👩‍🏫 Багшаас ирсэн</span>
              </div>
              {notice && <div className="success-banner" role="status"><span>🎉</span><strong>{notice}</strong><button type="button" onClick={() => setNotice('')} aria-label="Мэдэгдэл хаах">×</button></div>}
              <div className="quest-grid">
                {quests.map((quest) => {
                  const done = completedQuests.includes(quest.id);
                  return (
                    <article className={`quest-card ${done ? 'quest-card--done' : ''}`} key={quest.id}>
                      <div className="quest-card-top"><span className="quest-icon">{quest.icon}</span><span className="exp-tag">✦ {quest.exp} EXP</span></div>
                      <span className="subject-tag">{quest.subject}</span>
                      <h3>{quest.title}</h3>
                      <p>{quest.description}</p>
                      {done ? <span className="completed-label">✓ Гүйцэтгэсэн</span> : (
                        <div className="quest-actions">
                          <button type="button" className="solo-button" onClick={() => startQuest(quest, 'solo')}>Ганцаараа</button>
                          <button type="button" className="group-button" onClick={() => { setPendingGroupQuest(quest); setTab('friends'); setNotice(''); }}>Найзуудтай</button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="friends-section">
              <div className="section-intro">
                <div><span className="step-label">ТАНЫ АНГИЙНХАН</span><h2>Хамтдаа тоглоё!</h2></div>
                <span className="teacher-badge">🔒 Зөвхөн ангийнхан</span>
              </div>
              <p className="friends-description">Даалгавраа хамт хийх найзуудаа сонгоорой. Demo хувилбарт урилга зөвхөн дэлгэц дээр харагдана.</p>
              <div className="friend-list">
                {classmates.map((friend) => {
                  const selected = selectedFriends.includes(friend.name);
                  return (
                    <button
                      type="button"
                      className={`friend-row ${selected ? 'friend-row--selected' : ''}`}
                      key={friend.name}
                      aria-pressed={selected}
                      onClick={() => toggleFriend(friend.name)}
                    >
                      <span className="friend-avatar">{friend.avatar}</span>
                      <span className="friend-details"><strong>{friend.name}</strong><small><i />{friend.status}</small></span>
                      <span className="friend-select">{selected ? '✓ Сонгосон' : '+ Сонгох'}</span>
                    </button>
                  );
                })}
              </div>
              {selectedFriends.length > 0 && (
                <div className="invite-panel" role="status">
                  <span>👫</span>
                  <div><strong>{selectedFriends.join(', ')}-тай хамт даалгавар хийхэд бэлэн!</strong><small>Тоглоомын demo: жинхэнэ multiplayer одоогоор холбогдоогүй.</small></div>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      if (pendingGroupQuest) {
                        startQuest(pendingGroupQuest, 'friends');
                      } else {
                        setTab('tasks');
                      }
                    }}
                  >
                    {pendingGroupQuest ? 'Хамт эхлүүлэх →' : 'Даалгавар сонгох →'}
                  </button>
                </div>
              )}
              <section className="local-chat" aria-label="Локал demo чат">
                <div className="local-chat-heading">
                  <div>
                    <span className="step-label">БИЧВЭРЭЭ ОРУУЛААРАЙ</span>
                    <h3>Ангийн чат <span>DEMO</span></h3>
                  </div>
                  <small>Зөвхөн энэ хөтөчид харагдана</small>
                </div>
                <p className="local-chat-notice">Энэ бол локал demo. Бичсэн зүйл ангийнханд дамжихгүй, хадгалагдахгүй.</p>
                <div className="chat-transcript" role="log" aria-live="polite" aria-label="Таны илгээсэн demo зурвасууд">
                  {chatMessages.length === 0 ? (
                    <p className="chat-empty">Мессеж хараахан алга. Ангийн хүнээ сонгоод бичиж үзээрэй.</p>
                  ) : chatMessages.map((message) => (
                    <article className="chat-message" key={message.id}>
                      <div className="chat-message-meta"><strong>Та → {message.recipients.join(', ')}</strong><time>{message.time}</time></div>
                      <p>{message.text}</p>
                    </article>
                  ))}
                </div>
                <form className="chat-composer" onSubmit={sendChatMessage}>
                  <label className="visually-hidden" htmlFor="class-chat-message">Мессеж бичих</label>
                  <input
                    id="class-chat-message"
                    type="text"
                    value={chatText}
                    maxLength={240}
                    placeholder={selectedFriends.length ? `${selectedFriends.join(', ')}-д бичих...` : 'Эхлээд ангийн хүнээ сонгоно уу'}
                    disabled={selectedFriends.length === 0}
                    onChange={(event) => setChatText(event.target.value)}
                  />
                  <span className="chat-character-count">{chatText.length}/240</span>
                  <button type="submit" className="primary-button" disabled={!chatText.trim() || selectedFriends.length === 0}>Илгээх →</button>
                </form>
              </section>
              <div className="preset-reactions"><span>Хурдан мэндчилгээ:</span>{['👋 Сайн уу!', '⭐ Хамт тоглох уу?', '😊 Сайхан өдөр!'].map((message) => <button type="button" key={message} onClick={() => setNotice(`${message} (demo)`)}>{message}</button>)}</div>
              {notice && <div className="success-banner" role="status"><span>💬</span><strong>{notice}</strong><button type="button" onClick={() => setNotice('')} aria-label="Мэдэгдэл хаах">×</button></div>}
            </section>
          )}
          <p className="demo-disclaimer">Octoland demo · Ахиц энэ хөтөч дээр түр хадгалагдана · Нээлттэй чат болон бодит multiplayer идэвхгүй</p>
        </section>
      )}

      {screen !== 'school' && (
        <footer className="footer">
          <span>Хүүхдэд зориулсан суралцах, тоглох орчин</span>
          <span>Octoland · хөгжүүлэлтийн demo</span>
        </footer>
      )}
    </main>
  );
}
