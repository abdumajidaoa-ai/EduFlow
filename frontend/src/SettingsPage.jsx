import { useState } from 'react'
import { KeyRound, UserRound } from 'lucide-react'
import api, { getErrorMessage } from './api'

export default function SettingsPage({ user, onUpdated }) {
  const [profile, setProfile] = useState({ fullName: user.fullName, email: user.email })
  const [password, setPassword] = useState({ currentPassword: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  function toggleTheme() {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
  }

  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.patch('/auth/me', profile)
      onUpdated(data.user)
      setMessage('Profil maʼlumotlari saqlandi.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.patch('/auth/me', password)
      onUpdated(data.user)
      setPassword({ currentPassword: '', password: '' })
      setMessage('Parol xavfsiz yangilandi.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="resource-content">
      <div className="resource-intro"><div><h2>Sozlamalar</h2><p>Administrator profilingiz va xavfsizlik sozlamalari.</p></div></div>
      {message && <div className="settings-notice success-notice">{message}</div>}
      {error && <div className="settings-notice error-notice">{error}</div>}
      <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon"><UserRound size={18} /></span><div><h3>Profil maʼlumotlari</h3><p>Hisobingizda ko‘rsatiladigan ism va email.</p></div></div><form className="settings-form" onSubmit={saveProfile}><label className="field-label">To‘liq ism<input required minLength="2" maxLength="120" value={profile.fullName} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} /></label><label className="field-label">Email manzil<input required type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label><div className="settings-actions"><span className="role-pill">{user.role === 'ADMIN' ? 'Administrator' : 'Xodim'}</span><button className="primary-button" disabled={busy}>O‘zgarishlarni saqlash</button></div></form></section>
      <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon key-icon"><KeyRound size={18} /></span><div><h3>Parolni yangilash</h3><p>Hisobingizni himoyalash uchun kuchli paroldan foydalaning.</p></div></div><form className="settings-form" onSubmit={savePassword}><label className="field-label">Amaldagi parol<input required type="password" autoComplete="current-password" minLength="1" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} /></label><label className="field-label">Yangi parol<input required type="password" autoComplete="new-password" minLength="8" value={password.password} onChange={(event) => setPassword({ ...password, password: event.target.value })} /><small className="field-hint">Kamida 8 ta belgidan foydalaning.</small></label><div className="settings-actions"><span className="secure-note"><KeyRound size={14} /> Parol bazada bcrypt orqali xeshlanadi.</span><button className="primary-button" disabled={busy}>Parolni yangilash</button></div></form></section>
      <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon"><UserRound size={18} /></span><div><h3>Ko‘rinish</h3><p>Light yoki Dark interfeys mavzusini tanlang.</p></div></div><div className="settings-actions"><span>{dark ? 'Dark mode yoqilgan' : 'Light mode yoqilgan'}</span><button type="button" className="secondary-button" onClick={toggleTheme}>{dark ? 'Light mode' : 'Dark mode'}</button></div></section>
    </div>
  )
}
