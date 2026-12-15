import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Banknote, BookOpen, GraduationCap, Receipt, Users, Wallet } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api, { getErrorMessage } from './api'

const currency = new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 })
const compactCurrency = (value) => `${new Intl.NumberFormat('uz-UZ', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} so‘m`
const shortDate = (value) => new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'short' }).format(new Date(value))

const statCards = [
  { key: 'students', label: 'Jami o‘quvchilar', icon: Users, tone: 'blue', format: (value) => value.toLocaleString('uz-UZ') },
  { key: 'teachers', label: 'Ustozlar', icon: GraduationCap, tone: 'violet', format: (value) => value.toLocaleString('uz-UZ') },
  { key: 'courses', label: 'Kurslar', icon: BookOpen, tone: 'amber', format: (value) => value.toLocaleString('uz-UZ') },
  { key: 'groups', label: 'Guruhlar', icon: Users, tone: 'green', format: (value) => value.toLocaleString('uz-UZ') },
]

export default function Dashboard({ user: _user }) {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [today] = useState(() => new Date())

  useEffect(() => {
    let active = true
    api.get('/dashboard')
      .then(({ data }) => { if (active) setDashboard(data) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <div className="page-loading"><span className="spinner" /> Maʼlumotlar yuklanmoqda…</div>
  if (error) return <div className="error-state"><div><h3>Dashboard yuklanmadi</h3><p>{error}</p><button className="secondary-button" onClick={() => window.location.reload()}>Qayta yuklash</button></div></div>

  const stats = dashboard.stats
  const payments = dashboard.recentPayments

  if (dashboard.role && dashboard.role !== 'ADMIN') {
    const roleLabels = {
      TEACHER: ['Mening guruhlarim', 'O‘quvchilar soni', 'Bugungi darslar', 'Uyga vazifalar'],
      STUDENT: ['Mening kurslarim', 'Davomat foizi', 'O‘rtacha baho', 'Qarzdorlik'],
      PARENT: ['Farzandlar', 'Davomat yozuvlari', 'Baho yozuvlari', 'Qarzdorlik'],
      MANAGER: ['Bugungi yangi o‘quvchilar', 'Faol guruhlar', 'Bugungi to‘lovlar', 'Qarzdorlik'],
    }
    const values = dashboard.role === 'TEACHER'
      ? [stats.groups, stats.students, stats.todayLessons, stats.homework]
      : dashboard.role === 'STUDENT'
        ? [stats.courses, `${stats.attendanceRate}%`, stats.averageGrade, currency.format(stats.pendingPayments)]
        : dashboard.role === 'PARENT'
          ? [stats.children, stats.attendanceRecords, stats.grades, currency.format(stats.debt)]
          : [stats.newStudents, stats.activeGroups, currency.format(stats.todayPayments), currency.format(stats.debt)]
    return <div className="dashboard-content"><div className="welcome-strip"><div><span className="eyebrow muted-eyebrow">{({ TEACHER: 'USTOZ PANELI', STUDENT: 'O‘QUVCHI PANELI', PARENT: 'OTA-ONA PANELI', MANAGER: 'MENEJER PANELI' })[dashboard.role]}</span><h2>Umumiy ko‘rinish</h2><p>Sizga tegishli real maʼlumotlar.</p></div></div><div className="stats-grid role-stats-grid">{values.map((value, index) => <article className="stat-card" key={roleLabels[dashboard.role][index]}><div className={`stat-icon ${['blue', 'violet', 'amber', 'green'][index]}`}><Users size={19} /></div><span className="stat-label">{roleLabels[dashboard.role][index]}</span><strong className="stat-value">{value}</strong></article>)}</div></div>
  }

  return (
    <div className="dashboard-content">
      <div className="welcome-strip">
        <div><span className="eyebrow muted-eyebrow">MARKAZINGIZNING BUGUNGI HOLATI</span><h2>Umumiy ko‘rinish</h2><p>Taʼlim jarayonlaringiz va muhim ko‘rsatkichlar bir joyda.</p></div>
        <div className="welcome-date">{new Intl.DateTimeFormat('uz-UZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(today)}</div>
      </div>
      <div className="stats-grid">
        {statCards.map(({ key, label, icon: Icon, tone, format }) => (
          <article className="stat-card" key={key}>
            <div className={`stat-icon ${tone}`}><Icon size={19} /></div>
            <span className="stat-label">{label}</span>
            <strong className="stat-value">{format(stats[key])}</strong>
            <span className="stat-caption">Bazadagi joriy jami</span>
          </article>
        ))}
      </div>
      <div className="finance-grid">
        <article className="finance-card revenue">
          <div className="finance-card-icon"><Banknote size={19} /></div>
          <div><span className="stat-label">Umumiy tushum</span><strong>{currency.format(stats.revenue)}</strong><small>Barcha tasdiqlangan to‘lovlar</small></div>
          <ArrowUpRight className="finance-trend" size={20} />
        </article>
        <article className="finance-card debt">
          <div className="finance-card-icon"><Wallet size={19} /></div>
          <div><span className="stat-label">Kutilayotgan to‘lovlar</span><strong>{currency.format(stats.debt)}</strong><small>To‘lanishi kutilayotgan summa</small></div>
          <ArrowDownRight className="finance-trend" size={20} />
        </article>
        <article className="finance-card today">
          <div className="finance-card-icon"><Receipt size={19} /></div>
          <div><span className="stat-label">Bugungi to‘lovlar</span><strong>{currency.format(stats.todayRevenue)}</strong><small>{stats.todayPayments} ta tasdiqlangan to‘lov</small></div>
          <Receipt className="finance-trend" size={19} />
        </article>
      </div>
      <div className="dashboard-lower">
        <article className="panel chart-panel">
          <div className="panel-heading"><div><h3>Moliyaviy ko‘rsatkichlar</h3><p>Oxirgi 6 oy · maʼlumotlar bazasidan</p></div><span className="chart-legend"><i /> Tushum</span></div>
          <div className="chart-area">
            {dashboard.monthly.some((month) => month.revenue > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dashboard.monthly} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eef0f4" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 12 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 11 }} tickFormatter={compactCurrency} width={75} />
                  <Tooltip formatter={(value) => [currency.format(value), 'Tushum']} contentStyle={{ borderRadius: 12, border: '1px solid #eef0f4', boxShadow: '0 8px 24px #17203312' }} />
                  <Line type="monotone" dataKey="revenue" stroke="#5468f5" strokeWidth={3} dot={{ r: 4, fill: '#5468f5', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : <div className="chart-empty"><span className="empty-chart-icon"><Banknote size={20} /></span><strong>Hozircha tushum maʼlumoti yo‘q</strong><span>To‘lovlar kiritilgach, oylik statistika shu yerda ko‘rinadi.</span></div>}
          </div>
        </article>
        <article className="panel student-chart-panel">
          <div className="panel-heading"><div><h3>O‘quvchilar dinamikasi</h3><p>Oylar kesimida yangi o‘quvchilar</p></div></div>
          <div className="student-chart-area">
            {dashboard.monthly.some((month) => month.students > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dashboard.monthly} margin={{ top: 12, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="#eef0f4" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 11 }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip formatter={(value) => [`${value} nafar`, 'Yangi o‘quvchi']} contentStyle={{ borderRadius: 12, border: '1px solid #eef0f4' }} />
                  <Line type="monotone" dataKey="students" stroke="#24b890" strokeWidth={3} dot={{ r: 4, fill: '#24b890', strokeWidth: 2, stroke: '#fff' }} />
                </LineChart>
              </ResponsiveContainer>
            ) : <div className="chart-empty"><span className="empty-chart-icon green-empty"><Users size={20} /></span><strong>Yangi o‘quvchilar yo‘q</strong><span>Qo‘shilgan o‘quvchilar statistikasi shu yerda ko‘rinadi.</span></div>}
          </div>
        </article>
      </div>
      <section className="panel payments-panel">
        <div className="panel-heading"><div><h3>So‘nggi to‘lovlar</h3><p>Eng oxirgi kiritilgan moliyaviy amallar</p></div><span className="table-count">{payments.length} ta yozuv</span></div>
        {payments.length ? (
          <div className="table-scroll"><table><thead><tr><th>O‘QUVCHI</th><th>SANA</th><th>USUL</th><th>HOLATI</th><th className="numeric">SUMMA</th></tr></thead><tbody>
            {payments.map((payment) => <tr key={payment.id}><td><div className="person-cell"><span className="person-avatar">{(payment.student?.user?.fullName || '?').slice(0, 1)}</span><strong>{payment.student?.user?.fullName || 'Nomaʼlum'}</strong></div></td><td>{shortDate(payment.paidAt || payment.createdAt)}</td><td>{({ CASH: 'Naqd', CARD: 'Karta', BANK: 'Bank' })[payment.method] || payment.method}</td><td><span className={`status-badge ${payment.status.toLowerCase()}`}>{({ PAID: 'To‘langan', PENDING: 'Kutilmoqda', CANCELLED: 'Bekor qilingan' })[payment.status]}</span></td><td className="numeric amount-cell">{currency.format(Number(payment.amount))}</td></tr>)}
          </tbody></table></div>
        ) : <div className="empty-state compact-empty"><span className="empty-icon"><Banknote size={20} /></span><strong>To‘lovlar hali mavjud emas</strong><span>Yangi to‘lov qo‘shilgach, u shu yerda ko‘rinadi.</span></div>}
      </section>
    </div>
  )
}
