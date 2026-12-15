import { useEffect, useState } from 'react'
import { AlertCircle, Users } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api, { getErrorMessage } from './api'

const money = new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 })

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/analytics')
      .then((response) => { if (active) setData(response.data) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <div className="page-loading"><span className="spinner" /> Analitika yuklanmoqda…</div>
  if (error) return <div className="error-state"><div><h3>Analitikani yuklab bo‘lmadi</h3><p>{error}</p><button className="secondary-button" onClick={() => window.location.reload()}>Qayta yuklash</button></div></div>

  const groupLabels = { ACTIVE: 'Faol', INACTIVE: 'Faol emas', COMPLETED: 'Yakunlangan' }
  const groups = data.groups.map((group) => ({ holat: groupLabels[group.status] || group.status, soni: group.count }))
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

  function exportReport(type, format) {
    window.open(`${apiBase}/reports/${type}/export/${format}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="dashboard-content">
      <div className="welcome-strip"><div><span className="eyebrow muted-eyebrow">MARKAZINGIZNING TAHLILI</span><h2>Analitika va hisobotlar</h2><p>Maʼlumotlar joriy PostgreSQL bazasidan hisoblanadi.</p></div></div>
      <div className="report-toolbar"><span>Hisobotlarni yuklab olish</span><div><button className="secondary-button" onClick={() => exportReport('students', 'xlsx')}>O‘quvchilar · Excel</button><button className="secondary-button" onClick={() => exportReport('payments', 'pdf')}>To‘lovlar · PDF</button><button className="secondary-button" onClick={() => exportReport('debtors', 'xlsx')}>Qarzdorlar · Excel</button></div></div>
      <div className="analytics-summary">
        <article className="stat-card"><div className="stat-icon blue"><Users size={19} /></div><span className="stat-label">Jami o‘quvchilar</span><strong className="stat-value">{data.students.toLocaleString('uz-UZ')}</strong><span className="stat-caption">Barcha ro‘yxatdan o‘tganlar</span></article>
        <article className="stat-card"><div className="stat-icon green"><Users size={19} /></div><span className="stat-label">Faol ustozlar</span><strong className="stat-value">{data.teachers.active.toLocaleString('uz-UZ')}</strong><span className="stat-caption">{data.teachers.inactive} nafar faol emas</span></article>
        <article className="stat-card"><div className="stat-icon amber"><AlertCircle size={19} /></div><span className="stat-label">Qarzdorlik</span><strong className="stat-value analytics-money">{money.format(data.debt)}</strong><span className="stat-caption">Kutilayotgan to‘lovlar jami</span></article>
      </div>
      <div className="dashboard-lower analytics-charts">
        <section className="panel chart-panel"><div className="panel-heading"><div><h3>Oylik daromad</h3><p>So‘nggi 12 oy · tasdiqlangan to‘lovlar</p></div><span className="chart-legend"><i /> Daromad</span></div><div className="analytics-chart-area">{data.monthly.some((month) => month.revenue > 0) ? <ResponsiveContainer width="100%" height="100%"><LineChart data={data.monthly} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="#eef0f4" strokeDasharray="4 5" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 10 }} tickFormatter={(value) => new Intl.NumberFormat('uz-UZ', { notation: 'compact' }).format(value)} width={54} /><Tooltip formatter={(value) => [money.format(value), 'Daromad']} /><Line type="monotone" dataKey="revenue" stroke="#5668f5" strokeWidth={3} dot={{ r: 3, fill: '#5668f5' }} /></LineChart></ResponsiveContainer> : <div className="chart-empty"><strong>To‘lovlar bo‘yicha maʼlumot mavjud emas</strong><span>To‘lovlar qayd etilgach, oylik daromad ko‘rinadi.</span></div>}</div></section>
        <section className="panel chart-panel"><div className="panel-heading"><div><h3>Guruhlar holati</h3><p>Guruhlar joriy holati bo‘yicha</p></div></div><div className="analytics-chart-area">{groups.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={groups} margin={{ top: 14, right: 8, left: -20, bottom: 0 }}><CartesianGrid stroke="#eef0f4" strokeDasharray="4 5" vertical={false} /><XAxis dataKey="holat" axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 10 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 10 }} allowDecimals={false} /><Tooltip formatter={(value) => [`${value} ta`, 'Guruh']} /><Bar dataKey="soni" fill="#24b890" radius={[6, 6, 0, 0]} maxBarSize={56} /></BarChart></ResponsiveContainer> : <div className="chart-empty"><strong>Guruhlar mavjud emas</strong><span>Yangi guruhlar yaratilgach, tahlil ko‘rinadi.</span></div>}</div></section>
      </div>
      <section className="panel payments-panel debt-panel"><div className="panel-heading"><div><h3>Qarzdorlik hisoboti</h3><p>Eng katta kutilayotgan to‘lovlar</p></div></div>{data.indebtedStudents.length ? <div className="table-scroll"><table><thead><tr><th>O‘QUVCHI</th><th className="numeric">QARZDORLIK</th></tr></thead><tbody>{data.indebtedStudents.map((student) => <tr key={student.studentId}><td><div className="person-cell"><span className="person-avatar">{student.fullName.slice(0, 1)}</span><strong>{student.fullName}</strong></div></td><td className="numeric amount-cell">{money.format(student.amount)}</td></tr>)}</tbody></table></div> : <div className="empty-state compact-empty"><strong>Qarzdorlik mavjud emas</strong><span>Hozircha kutilayotgan to‘lovlar yo‘q.</span></div>}</section>
    </div>
  )
}
