import { useState } from 'react'
import { ArrowRight, BookOpen, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import api, { getErrorMessage } from './api'

const demoAccounts = [
  { role: 'ADMIN', label: 'Admin', email: 'admin@education.uz', password: 'Admin123!' },
  { role: 'TEACHER', label: 'Ustoz', email: 'teacher@education.uz', password: 'Teacher123!' },
  { role: 'STUDENT', label: 'O‘quvchi', email: 'student@education.uz', password: 'Student123!' },
  { role: 'PARENT', label: 'Ota-ona', email: 'parent@education.uz', password: 'Parent123!' },
  { role: 'MANAGER', label: 'Menejer', email: 'manager@education.uz', password: 'Manager123!' },
]

export default function Login({ setupRequired, onAuthenticated, startupError, onRetry }) {
  const [mode, setMode] = useState(setupRequired ? 'setup' : 'login')
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'STUDENT', phone: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [year] = useState(() => new Date().getFullYear())

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const endpoint = mode === 'setup' ? '/auth/setup' : mode === 'register' ? '/auth/register' : '/auth/login'
      const { data } = await api.post(endpoint, form)
      onAuthenticated(data.user)
      window.location.replace('/')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function fillDemoAccount(account) {
    setMode('login')
    setError('')
    const demoForm = { fullName: '', role: 'STUDENT', phone: '', email: account.email, password: account.password }
    setForm(demoForm)
    setBusy(true)
    try {
      const { data } = await api.post('/auth/login', demoForm)
      onAuthenticated(data.user)
      window.location.replace('/')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-screen">
      <section className="login-showcase">
        <div className="showcase-brand"><span className="brand-mark"><GraduationCap size={24} /></span><span>Edu<span className="brand-accent">Flow</span></span></div>
        <div className="showcase-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> TAʼLIM MARKAZI BOSHQARUVI</div>
          <h1>Taʼlimni boshqarish<br />endi <span>soddaroq.</span></h1>
          <p>O‘quvchilar, darslar va moliyaviy jarayonlaringiz — barchasi bir joyda.</p>
        </div>
        <div className="showcase-footer"><BookOpen size={16} /> Taʼlim markazingiz uchun yagona boshqaruv platformasi</div>
        <div className="showcase-orb orb-one" /><div className="showcase-orb orb-two" />
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="login-icon"><LockKeyhole size={21} /></div>
          <span className="eyebrow muted-eyebrow">{mode === 'setup' ? 'BOSHLANG‘ICH SOZLASH' : mode === 'register' ? 'YANGI HISOB' : 'XUSH KELIBSIZ'}</span>
          <h2>{mode === 'setup' ? 'Administrator yarating' : mode === 'register' ? 'Ro‘yxatdan o‘ting' : 'Hisobingizga kiring'}</h2>
          <p className="login-description">
            {mode === 'setup' ? 'Birinchi administrator hisobini yarating va boshqaruvni boshlang.' : mode === 'register' ? 'O‘quvchi yoki ota-ona hisobini yarating.' : 'Davom etish uchun hisob maʼlumotlaringizni kiriting.'}
          </p>
          {startupError && <div className="inline-error">{startupError} <button type="button" onClick={onRetry}>Qayta urinish</button></div>}
          {error && <div className="inline-error">{error}</div>}
          <form onSubmit={submit} className="login-form">
            {(mode === 'setup' || mode === 'register') && (
              <label className="field-label">To‘liq ism
                <input required minLength="2" maxLength="120" autoComplete="name" placeholder="Masalan, Ali Valiyev" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
              </label>
            )}
            {mode === 'register' && (
              <>
                <label className="field-label">Rol
                  <select className="login-select" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                    <option value="STUDENT">O‘quvchi</option>
                    <option value="PARENT">Ota-ona</option>
                  </select>
                </label>
                <label className="field-label">Telefon
                  <input type="tel" maxLength="40" placeholder="+998..." value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
                </label>
              </>
            )}
            <label className="field-label">Email manzil
              <span className="input-icon"><Mail size={17} /><input required type="email" autoComplete="username" placeholder="siz@markaz.uz" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></span>
            </label>
            <label className="field-label">Parol
              <span className="input-icon"><LockKeyhole size={17} /><input required minLength={mode === 'setup' ? 8 : 1} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'setup' ? 'new-password' : 'current-password'} placeholder={mode === 'setup' ? 'Kamida 8 ta belgi' : 'Parolingiz'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><button className="icon-button password-toggle" type="button" aria-label="Parolni ko‘rsatish" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
            </label>
            <button type="submit" className="primary-button login-submit" disabled={busy || Boolean(startupError)}>
              {busy ? 'Tekshirilmoqda…' : mode === 'setup' ? 'Administratorni yaratish' : mode === 'register' ? 'Ro‘yxatdan o‘tish' : 'Tizimga kirish'} {!busy && <ArrowRight size={17} />}
            </button>
          </form>
          {mode === 'login' && (
            <div className="demo-accounts">
              <div className="demo-accounts-heading"><span>DEMO ACCOUNTS</span><small>Rol tugmasini bosing — avtomatik login qilinadi</small></div>
              <div className="demo-account-grid">
                {demoAccounts.map((account) => (
                  <button key={account.role} type="button" className="demo-account-button" onClick={() => fillDemoAccount(account)}>
                    <span>{account.role}</span>
                    <strong>{account.label}</strong>
                  </button>
                ))}
              </div>
            </div>
          )}
          {(setupRequired || mode === 'register' || mode === 'login') && (
            <button className="text-button login-switch" type="button" onClick={() => { setMode(mode === 'setup' ? 'login' : mode === 'register' ? 'login' : setupRequired ? 'setup' : 'register'); setError('') }}>
              {mode === 'setup' ? 'Hisobingiz bormi? Tizimga kiring' : mode === 'register' ? 'Hisobingiz bormi? Tizimga kiring' : setupRequired ? 'Birinchi marta kelyapsizmi? Administrator yarating' : 'Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting'}
            </button>
          )}
          <div className="secure-note"><ShieldCheck size={15} /> Himoyalangan ulanish · Parollar shifrlangan holda saqlanadi</div>
        </div>
        <div className="login-copyright">© {year} EduFlow · Taʼlim markazlari uchun</div>
      </section>
    </main>
  )
}
