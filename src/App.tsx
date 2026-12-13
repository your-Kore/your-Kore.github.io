import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowDownRight,
  Download,
  Share,
  MoreVertical,
  Smartphone,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Heart,
  Home,
  ImagePlus,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Settings2,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import type { Session, User } from '@supabase/supabase-js'
import { Logo } from '@/components/Logo'
import { SocialWorkspace } from '@/components/SocialWorkspace'
import { fetchProfile, initials, saveProfile, uploadAvatar } from '@/lib/profile'
import { isSupabaseConfigured, supabase, getAppRedirectUrl } from '@/lib/supabase'
import type { ProfileRow, ProfileVisibility } from '@/types/database'

type AuthMode = 'login' | 'register' | 'forgot'
type Area = 'home' | 'explore' | 'messages' | 'notifications' | 'profile' | 'settings'

const navigation: { id: Area; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Главная', icon: Home },
  { id: 'explore', label: 'Обзор', icon: Compass },
  { id: 'messages', label: 'Сообщения', icon: MessageCircle },
  { id: 'notifications', label: 'Уведомления', icon: Bell },
  { id: 'profile', label: 'Профиль', icon: UserRound },
]

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Что-то пошло не так'
  if (/invalid login credentials/i.test(message)) return 'Неверная почта или пароль.'
  if (/email not confirmed/i.test(message)) return 'Подтверди электронную почту по ссылке из письма.'
  if (/user already registered/i.test(message)) return 'Аккаунт с такой почтой уже существует. Попробуй войти.'
  if (/password should be at least/i.test(message)) return 'Пароль слишком короткий.'
  if (/fetch/i.test(message)) return 'Не удалось связаться с сервером. Проверь интернет и настройки Supabase.'
  return message
}

function Avatar({ profile, size = 'md' }: { profile: ProfileRow | null; size?: 'sm' | 'md' | 'lg' }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    const path = profile?.avatar_path
    if (!supabase || !path) {
      setSrc(null)
      return () => { active = false }
    }
    supabase.storage.from('avatars').createSignedUrl(path, 3600).then(({ data, error }) => {
      if (active) setSrc(error ? null : data.signedUrl)
    })
    return () => { active = false }
  }, [profile?.avatar_path])
  return (
    <span className={`avatar avatar-${size}`}>
      {src ? <img src={src} alt="" /> : <span>{initials(profile?.display_name ?? 'Kore member')}</span>}
    </span>
  )
}

function AuthScreen({ onInstall, installPlatform, onCloseInstallGuide }: { onInstall: () => void; installPlatform: InstallPlatform | null; onCloseInstallGuide: () => void }) {
  const [mode, setMode] = useState<AuthMode>('register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [acceptedRules, setAcceptedRules] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  function switchMode(next: AuthMode) {
    setMode(next)
    setMessage(null)
    setPassword('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'register') {
        const normalizedUsername = username.trim().toLowerCase()
        if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
          throw new Error('Username: 3–24 символа, только латинские буквы, цифры и _.')
        }
        if (displayName.trim().length < 2) throw new Error('Укажи имя длиной не менее 2 символов.')
        if (password.length < 10) throw new Error('Пароль должен содержать минимум 10 символов.')
        if (!acceptedRules) throw new Error('Подтверди согласие с правилами и политикой приватности.')
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: getAppRedirectUrl(),
            data: { username: normalizedUsername, display_name: displayName.trim() },
          },
        })
        if (error) throw error
        if (!data.session) {
          setMessage({ type: 'success', text: 'Почти готово! Проверь почту и перейди по ссылке подтверждения, чтобы войти в Kore.' })
        } else {
          setMessage({ type: 'success', text: 'Аккаунт создан. Добро пожаловать в Kore!' })
        }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${getAppRedirectUrl()}?flow=recovery` })
        if (error) throw error
        setMessage({ type: 'success', text: 'Если аккаунт существует, мы отправили письмо для восстановления пароля.' })
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      }
    } catch (error) {
      setMessage({ type: 'error', text: friendlyError(error) })
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'register' ? 'Твоё пространство начинается здесь.' : mode === 'forgot' ? 'Вернём тебе доступ.' : 'С возвращением.'
  const subtitle = mode === 'register' ? 'Создай аккаунт и найди своё место в Kore.' : mode === 'forgot' ? 'Укажи почту, и мы отправим ссылку для восстановления.' : 'Рады снова видеть тебя в Kore.'

  return (
    <main className="auth-shell">
      <section className="auth-story">
        <div className="auth-story-top"><Logo /><div className="auth-story-actions"><button className="install-button" onClick={onInstall}><Download size={15} /> Скачать приложение</button><span className="beta-chip"><span /> EARLY ACCESS</span></div></div>
        <div className="auth-story-copy">
          <div className="eyebrow"><Sparkles size={14} /> A SOCIAL SPACE FOR EVERYONE</div>
          <h1>Ближе к тем,<br />кто <span>важен.</span></h1>
          <p>Место для мыслей, разговоров и людей, с которыми хочется делиться моментами.</p>
          <div className="story-pills"><span><Users size={15} /> Сообщества</span><span><MessageCircle size={15} /> Диалоги</span><span><Heart size={15} /> Реакции</span></div>
        </div>
        <div className="story-bottom"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="story-glow" /><span className="story-note">MAKE IT YOURS <ArrowDownRight size={15} /></span></div>
        <p className="auth-copyright">© {new Date().getFullYear()} KORE SOCIAL</p>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-mobile-brand"><Logo /><button className="install-button" onClick={onInstall}><Download size={15} /> Скачать приложение</button></div>
        <div className="auth-card">
          <div className="auth-card-heading">
            <div className="auth-icon"><LockKeyhole size={20} /></div>
            <div className="eyebrow">{mode === 'register' ? 'JOIN THE COMMUNITY' : mode === 'forgot' ? 'ACCOUNT RECOVERY' : 'WELCOME BACK'}</div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <div className="auth-mode-switch">
            <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Войти</button>
            <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>Создать аккаунт</button>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && <>
              <label className="field-label">Имя профиля<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Как тебя будут видеть" maxLength={40} autoComplete="name" required /></label>
              <label className="field-label">Username<div className="input-with-prefix"><span>@</span><input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} placeholder="yourname" maxLength={24} autoComplete="username" required /></div><small>3–24 символа: a–z, 0–9 и _</small></label>
            </>}
            <label className="field-label">Электронная почта<div className="input-with-icon"><Mail size={17} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required /></div></label>
            {mode !== 'forgot' && <label className="field-label">Пароль<div className="input-with-icon"><LockKeyhole size={17} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'register' ? 'Минимум 10 символов' : 'Твой пароль'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required /><button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>}
            {mode === 'register' && <label className="consent-row"><input type="checkbox" checked={acceptedRules} onChange={(e) => setAcceptedRules(e.target.checked)} /><span>Я ознакомился(лась) с <a href={`${import.meta.env.BASE_URL}terms.html`} target="_blank" rel="noreferrer">правилами</a> и <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">политикой приватности</a>, а также достиг(ла) минимального возраста для использования сервиса в моей стране.</span></label>}
            {message && <div className={`form-message ${message.type}`} role="status">{message.type === 'success' ? <CheckCircle2 size={17} /> : <ShieldCheck size={17} />}{message.text}</div>}
            <button className="primary-button full" type="submit" disabled={busy || (mode === 'register' && !acceptedRules)}>{busy ? 'Подожди…' : mode === 'register' ? 'Создать аккаунт' : mode === 'forgot' ? 'Отправить ссылку' : 'Войти'}<ArrowRight size={17} /></button>
          </form>
          <div className="auth-bottom-line">{mode === 'login' ? <><span>Забыл пароль?</span><button type="button" onClick={() => switchMode('forgot')}>Восстановить</button></> : mode === 'forgot' ? <><span>Вспомнил пароль?</span><button type="button" onClick={() => switchMode('login')}>Вернуться ко входу</button></> : <><span>Уже с нами?</span><button type="button" onClick={() => switchMode('login')}>Войти в аккаунт</button></>}</div>
          <div className="auth-privacy"><ShieldCheck size={14} /> Твой аккаунт и данные защищены политиками доступа.</div>
        </div>
        <p className="mobile-copyright">© {new Date().getFullYear()} KORE SOCIAL</p>
      </section>
      <InstallInstructions platform={installPlatform} onClose={onCloseInstallGuide} />
    </main>
  )
}

type InstallPlatform = 'ios' | 'android' | 'desktop' | 'installed'

function InstallInstructions({ platform, onClose }: { platform: InstallPlatform | null; onClose: () => void }) {
  if (!platform) return null
  const heading = platform === 'installed' ? 'Kore уже установлено' : 'Установи Kore на устройство'
  const description = platform === 'ios'
    ? 'Открой Kore в Safari, нажми «Поделиться» (значок квадрата со стрелкой вверх), выбери «На экран Домой», затем нажми «Добавить».'
    : platform === 'android'
      ? 'Открой меню Chrome ⋮ и выбери «Установить приложение» или «Добавить на главный экран». Если браузер покажет системное предложение, подтверди установку.'
      : platform === 'installed'
        ? 'Похоже, сайт уже запущен в режиме установленного приложения. Найди Kore на главном экране или в списке приложений.'
        : 'В Chrome или Edge открой меню браузера и выбери «Установить Kore» или «Установить приложение». После установки Kore появится в списке приложений.'
  return <div className="modal-backdrop install-guide-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="edit-modal install-guide-modal" role="dialog" aria-modal="true" aria-labelledby="install-guide-title">
      <div className="install-guide-icon"><Smartphone size={25} /></div>
      <div className="eyebrow">KORE APP</div>
      <h2 id="install-guide-title">{heading}</h2>
      <p>{description}</p>
      {platform === 'ios' && <div className="install-guide-tip"><Share size={16} /><span>В Safari кнопка «Поделиться» находится в нижней панели браузера.</span></div>}
      {platform === 'android' && <div className="install-guide-tip"><MoreVertical size={16} /><span>Рекомендуем Google Chrome или Microsoft Edge для установки.</span></div>}
      <button className="primary-button full" onClick={onClose}>Понятно</button>
    </section>
  </div>
}

function AppShell({ user, profile, onProfileChange, onSignOut, onInstall, installPlatform, onCloseInstallGuide }: {
  user: User
  profile: ProfileRow
  onProfileChange: (profile: ProfileRow) => void
  onSignOut: () => void
  onInstall: () => void
  installPlatform: InstallPlatform | null
  onCloseInstallGuide: () => void
}) {
  const [area, setArea] = useState<Area>('home')
  const [editOpen, setEditOpen] = useState(false)
  const [displayName, setDisplayName] = useState(profile.display_name)
  const [username, setUsername] = useState(profile.username)
  const [bio, setBio] = useState(profile.bio)
  const [visibility, setVisibility] = useState<ProfileVisibility>(profile.visibility)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => {
    setDisplayName(profile.display_name)
    setUsername(profile.username)
    setBio(profile.bio)
    setVisibility(profile.visibility)
  }, [profile])

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const updated = await saveProfile(user.id, { display_name: displayName, username, bio, visibility })
      onProfileChange(updated)
      setEditOpen(false)
    } catch (error) {
      window.alert(friendlyError(error))
    } finally {
      setSaving(false)
    }
  }

  async function handleAvatar(file?: File) {
    if (!file) return
    setUploading(true)
    try {
      const path = await uploadAvatar(user.id, file)
      onProfileChange({ ...profile, avatar_path: path })
    } catch (error) {
      window.alert(friendlyError(error))
    } finally {
      setUploading(false)
    }
  }

  const content = <SocialWorkspace user={user} profile={profile} area={area} onAreaChange={setArea} onEdit={() => setEditOpen(true)} />

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Logo />
          <div className="topbar-center"><span className="topbar-status"><i /> ТВОЁ ПРОСТРАНСТВО ДЛЯ ОБЩЕНИЯ</span></div>
          <div className="topbar-actions">
            <button className="install-button" onClick={onInstall}><Download size={15} /> Скачать приложение</button>
          </div>
        </div>
      </header>
      {mobileMenu && <button className="sidebar-backdrop" aria-label="Закрыть меню" onClick={() => setMobileMenu(false)} />}
      <div className="workspace">
        <aside className={`sidebar${mobileMenu ? ' sidebar-open' : ''}`}>
          <div className="sidebar-label">НАВИГАЦИЯ</div>
          <nav className="side-nav" aria-label="Основная навигация">
            {navigation.map(({ id, label, icon: Icon }) => <button key={id} className={area === id ? 'side-link active' : 'side-link'} onClick={() => { setArea(id); setMobileMenu(false) }}><Icon size={19} /><span>{label}</span></button>)}
            <button className={area === 'settings' ? 'side-link active' : 'side-link'} onClick={() => { setArea('settings'); setMobileMenu(false) }}><Settings2 size={19} /><span>Настройки</span></button>
          </nav>
          <div className="sidebar-bottom">
            <div className="upgrade-card"><span className="upgrade-icon"><Sparkles size={17} /></span><strong>Kore создаём вместе</strong><p>Делись идеями, находи близких по интересам людей и поддерживай разговор.</p><span className="upgrade-tag">ТВОЁ СООБЩЕСТВО</span></div>
          </div>
          <div className="sidebar-user"><Avatar profile={profile} /><div className="sidebar-user-copy"><strong>{profile.display_name}</strong><span>@{profile.username}</span></div><button className="icon-button tiny" onClick={onSignOut} title="Выйти"><LogOut size={17} /></button></div>
        </aside>
        <main className="main-column">
          <div className="mobile-mainbar">
            <button className="icon-button" onClick={() => setMobileMenu((value) => !value)} aria-label="Открыть меню"><Menu size={20} /></button>
            <Logo />
            <div className="mobile-mainbar-actions"><button className="mobile-install-button" onClick={onInstall} aria-label="Скачать приложение"><Download size={16} /><span>Скачать</span></button>
            <button className="icon-button" onClick={() => setArea('notifications')} aria-label="Уведомления"><Bell size={19} /></button></div>
          </div>
          {content}
        </main>
        <aside className="right-rail">
          <section className="rail-card profile-rail">
            <div className="rail-kicker"><UserRound size={14} /> ТВОЙ ПРОФИЛЬ</div>
            <div className="profile-rail-user"><Avatar profile={profile} size="lg" /><div><strong>{profile.display_name}</strong><span>@{profile.username}</span></div></div>
            <p>{profile.bio || 'Добавь пару слов о себе, чтобы другим участникам было проще познакомиться с тобой.'}</p>
            <button className="rail-action" onClick={() => setEditOpen(true)}>Редактировать профиль <ArrowRight size={15} /></button>
          </section>
          <section className="rail-card quick-rail">
            <div className="rail-kicker"><Sparkles size={14} /> С ЧЕГО НАЧАТЬ</div>
            <button onClick={() => setArea('explore')}><Compass size={17} /><span><strong>Найти людей</strong><small>Открой новые профили</small></span><ArrowRight size={15} /></button>
            <button onClick={() => setArea('messages')}><MessageCircle size={17} /><span><strong>Начать разговор</strong><small>Напиши знакомому</small></span><ArrowRight size={15} /></button>
          </section>
          <div className="rail-footer"><span>© {new Date().getFullYear()} KORE</span><a href={`${import.meta.env.BASE_URL}privacy.html`}>Приватность</a><a href={`${import.meta.env.BASE_URL}terms.html`}>Правила</a></div>
        </aside>
      </div>
      <nav className="mobile-nav" aria-label="Основная навигация">
        {navigation.map(({ id, label, icon: Icon }) => <button key={id} className={area === id ? 'active' : ''} onClick={() => setArea(id)}><Icon size={19} /><span>{label}</span></button>)}
      </nav>

      {editOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditOpen(false) }}>
        <section className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title">
          <div className="modal-head"><div><div className="eyebrow">YOUR IDENTITY</div><h2 id="edit-profile-title">Настроить профиль</h2></div><button className="icon-button" onClick={() => setEditOpen(false)} aria-label="Закрыть"><X size={19} /></button></div>
          <div className="avatar-editor"><Avatar profile={profile} size="lg" /><label className="upload-avatar">{uploading ? 'Загрузка…' : <><ImagePlus size={15} /> Изменить фото</>}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleAvatar(e.target.files?.[0])} disabled={uploading} /></label><small>JPG, PNG или WebP · до 3 МБ</small></div>
          <form className="edit-form" onSubmit={(e) => void saveChanges(e)}>
            <label className="field-label">Отображаемое имя<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} required /></label>
            <label className="field-label">Username<div className="input-with-prefix"><span>@</span><input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} maxLength={24} required /></div></label>
            <label className="field-label">О себе<textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3} placeholder="Пара слов о себе…" /><small>{bio.length}/160</small></label>
            <label className="field-label">Видимость профиля<select value={visibility} onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}><option value="public">Публичный — виден участникам Kore</option><option value="private">Приватный — виден только мне</option></select></label>
            <button className="primary-button full" type="submit" disabled={saving}>{saving ? 'Сохраняем…' : 'Сохранить профиль'} <Check size={17} /></button>
          </form>
        </section>
      </div>}
      <InstallInstructions platform={installPlatform} onClose={onCloseInstallGuide} />
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [checking, setChecking] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installPlatform, setInstallPlatform] = useState<InstallPlatform | null>(null)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('flow') === 'recovery' || window.location.hash.includes('type=recovery')) {
      setPasswordRecovery(true)
    }
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    const handleAppInstalled = () => { setInstallPrompt(null); setInstallPlatform(null) }
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  async function requestInstall() {
    if (installPrompt) {
      const promptEvent = installPrompt
      setInstallPrompt(null)
      try {
        await promptEvent.prompt()
        const choice = await promptEvent.userChoice
        if (choice.outcome === 'dismissed') setInstallPlatform(getInstallPlatform())
      } catch {
        setInstallPlatform(getInstallPlatform())
      }
      return
    }
    setInstallPlatform(getInstallPlatform())
  }

  function getInstallPlatform(): InstallPlatform {
    const nav = navigator as Navigator & { standalone?: boolean }
    if (window.matchMedia('(display-mode: standalone)').matches || nav.standalone) return 'installed'
    const userAgent = navigator.userAgent.toLowerCase()
    if (/iphone|ipad|ipod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
    if (/android/.test(userAgent)) return 'android'
    return 'desktop'
  }

  useEffect(() => {
    if (!supabase) {
      setChecking(false)
      return
    }
    let mounted = true
    const loadUserProfile = async (user: User | null) => {
      if (!user) {
        if (mounted) {
          setProfile(null)
          setProfileError('')
          setChecking(false)
        }
        return
      }
      try {
        const result = await fetchProfile(user.id)
        if (mounted) {
          setProfile(result)
          setProfileError('')
        }
      } catch (error) {
        if (mounted) setProfileError(friendlyError(error))
      } finally {
        if (mounted) setChecking(false)
      }
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.warn('Kore session restore:', error.message)
      if (mounted) {
        setSession(data.session)
        void loadUserProfile(data.session?.user ?? null)
      }
    })
    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setProfileError('')
        setChecking(false)
      } else {
        // Avoid awaiting Supabase calls inside the auth-state callback.
        window.setTimeout(() => { if (mounted) void loadUserProfile(nextSession.user) }, 0)
      }
    })
    return () => {
      mounted = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  async function signOut() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) window.alert(friendlyError(error))
  }

  if (checking) return <div className="boot-screen"><Logo /><span className="boot-spinner" /><p>Открываем Kore…</p></div>
  if (!isSupabaseConfigured || !supabase) return <ConfigurationScreen />
  if (!session) return <AuthScreen onInstall={() => void requestInstall()} installPlatform={installPlatform} onCloseInstallGuide={() => setInstallPlatform(null)} />
  if (passwordRecovery) return <PasswordRecoveryScreen onComplete={() => { setPasswordRecovery(false); window.history.replaceState({}, document.title, window.location.pathname) }} />
  if (!profile) return <ProfileRecovery user={session.user} error={profileError} onSignOut={() => void signOut()} onReady={setProfile} />
  return <AppShell user={session.user} profile={profile} onProfileChange={setProfile} onSignOut={() => void signOut()} onInstall={() => void requestInstall()} installPlatform={installPlatform} onCloseInstallGuide={() => setInstallPlatform(null)} />
}

function PasswordRecoveryScreen({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    if (password.length < 10) return setMessage('Пароль должен содержать минимум 10 символов.')
    if (password !== confirmPassword) return setMessage('Пароли не совпадают.')
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setMessage(friendlyError(error))
    else onComplete()
  }
  return <main className="boot-screen"><Logo /><section className="recovery-card"><div className="eyebrow">ACCOUNT SECURITY</div><h2>Новый пароль</h2><p>Задай новый пароль для своего аккаунта Kore.</p>{message && <div className="form-message error">{message}</div>}<form className="edit-form" onSubmit={(event) => void updatePassword(event)}><label className="field-label">Новый пароль<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} required /></label><label className="field-label">Повтори пароль<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={10} required /></label><button className="primary-button full" disabled={busy}>{busy ? 'Сохраняем…' : 'Обновить пароль'} <Check size={17} /></button></form></section></main>
}

function ConfigurationScreen() {
  return <main className="config-screen"><Logo /><div className="config-card"><div className="config-icon"><Settings2 size={22} /></div><h1>Остался один шаг.</h1><p>Kore подготовлен. Подключи свой Supabase-проект, чтобы включить регистрацию и профили.</p><ol><li>Скопируй <code>.env.example</code> в <code>.env.local</code>.</li><li>Добавь Project URL и Publishable key из Supabase.</li><li>Примени миграции из папки <code>supabase/migrations</code>.</li><li>Перезапусти <code>npm run dev</code>.</li></ol><a className="primary-button" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Открыть Supabase <ArrowRight size={16} /></a></div></main>
}

function ProfileRecovery({ user, error, onSignOut, onReady }: { user: User; error: string; onSignOut: () => void; onReady: (profile: ProfileRow) => void }) {
  const [username, setUsername] = useState(String(user.user_metadata.username ?? user.email?.split('@')[0] ?? ''))
  const [displayName, setDisplayName] = useState(String(user.user_metadata.display_name ?? 'New member'))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(error)
  async function createProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    try {
      const { data, error: insertError } = await (supabase as any).from('profiles').insert({ id: user.id, username: username.trim().toLowerCase(), display_name: displayName.trim() }).select('*').single()
      if (insertError) throw insertError
      onReady(data)
    } catch (reason) {
      setMessage(friendlyError(reason))
    } finally {
      setBusy(false)
    }
  }
  return <div className="boot-screen recovery-screen"><Logo /><div className="recovery-card"><h2>Завершим профиль</h2><p>Аккаунт создан, осталось проверить имя профиля.</p>{message && <p className="form-message error">{message}</p>}<form onSubmit={(e) => void createProfile(e)} className="edit-form"><label className="field-label">Имя<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></label><label className="field-label">Username<input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} required /></label><button className="primary-button full" disabled={busy}>{busy ? 'Создаём…' : 'Создать профиль'}</button></form><button className="text-action" onClick={onSignOut}>Выйти</button></div></div>
}

declare global {
  interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  }
}
