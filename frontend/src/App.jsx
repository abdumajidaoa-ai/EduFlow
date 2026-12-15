import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, Bell, BookOpen, CalendarDays, ChevronDown, GraduationCap, LayoutDashboard,
  LogOut, Menu, Settings, Users, Wallet, X,
} from 'lucide-react'
import api, { getErrorMessage } from './api'
import Login from './Login'
import './App.css'

const Dashboard = lazy(() => import('./Dashboard'))
const AnalyticsPage = lazy(() => import('./AnalyticsPage'))
const ResourcePage = lazy(() => import('./ResourcePage'))
const SettingsPage = lazy(() => import('./SettingsPage'))

const navigation = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/students', label: 'O‘quvchilar', icon: Users },
  { path: '/teachers', label: 'Ustozlar', icon: GraduationCap },
  { path: '/parents', label: 'Ota-onalar', icon: Users },
  { path: '/courses', label: 'Kurslar', icon: BookOpen },
  { path: '/groups', label: 'Guruhlar', icon: CalendarDays },
  { path: '/payments', label: 'To‘lovlar', icon: Wallet },
  { path: '/analytics', label: 'Analitika', icon: BarChart3 },
  { path: '/settings', label: 'Sozlamalar', icon: Settings },
]

const roleNavigation = {
  TEACHER: [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/groups', label: 'My Groups', icon: CalendarDays },
    { path: '/students', label: 'My Students', icon: Users },
    { path: '/lessons', label: 'Schedule', icon: CalendarDays },
    { path: '/attendances', label: 'Attendance', icon: BarChart3 },
    { path: '/grades', label: 'Grades', icon: BarChart3 },
    { path: '/homework', label: 'Homework', icon: BookOpen },
    { path: '/tests', label: 'Tests', icon: BarChart3 },
  ],
  STUDENT: [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/courses', label: 'My Courses', icon: BookOpen },
    { path: '/groups', label: 'My Group', icon: CalendarDays },
    { path: '/lessons', label: 'Schedule', icon: CalendarDays },
    { path: '/attendances', label: 'Attendance', icon: BarChart3 },
    { path: '/grades', label: 'Grades', icon: BarChart3 },
    { path: '/homework', label: 'Homework', icon: BookOpen },
    { path: '/tests', label: 'Tests', icon: BarChart3 },
  ],
  PARENT: [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/parents/children', label: 'My Children', icon: Users },
    { path: '/attendances', label: 'Attendance', icon: BarChart3 },
    { path: '/grades', label: 'Grades', icon: BarChart3 },
    { path: '/tests', label: 'Test Results', icon: BarChart3 },
    { path: '/payments', label: 'Payments', icon: Wallet },
  ],
  MANAGER: [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/students', label: 'Students', icon: Users },
    { path: '/groups', label: 'Groups', icon: CalendarDays },
    { path: '/enrollments', label: 'Enrollments', icon: Users },
    { path: '/payments', label: 'Payments', icon: Wallet },
    { path: '/analytics', label: 'Reports', icon: BarChart3 },
  ],
}

const roleRoutes = {
  ADMIN: new Set(['/', '/students', '/teachers', '/parents', '/managers', '/courses', '/groups', '/payments', '/analytics', '/settings', '/enrollments', '/lessons', '/attendances', '/grades', '/homework', '/homework-submissions', '/tests', '/notifications']),
  TEACHER: new Set(['/', '/groups', '/students', '/lessons', '/attendances', '/grades', '/homework', '/tests', '/notifications', '/settings']),
  STUDENT: new Set(['/', '/courses', '/groups', '/lessons', '/attendances', '/grades', '/homework', '/tests', '/payments', '/notifications', '/settings']),
  PARENT: new Set(['/', '/parents/children', '/attendances', '/grades', '/tests', '/payments', '/notifications', '/settings']),
  MANAGER: new Set(['/', '/students', '/groups', '/enrollments', '/payments', '/analytics', '/notifications', '/settings']),
}

const extraNavigation = [
  { path: '/enrollments', label: 'Yozilishlar', icon: Users },
  { path: '/lessons', label: 'Darslar', icon: CalendarDays },
  { path: '/attendances', label: 'Davomat', icon: BarChart3 },
  { path: '/grades', label: 'Baholar', icon: BarChart3 },
  { path: '/homework', label: 'Uyga vazifalar', icon: BookOpen },
  { path: '/tests', label: 'Testlar', icon: BarChart3 },
  { path: '/notifications', label: 'Bildirishnomalar', icon: Bell },
]

const moduleLabels = Object.fromEntries([...navigation, ...extraNavigation].map((item) => [item.path, item.label]))

function RoleRoute({ role, allowedPath, children }) {
  return roleRoutes[role]?.has(allowedPath) ? children : <Navigate to="/" replace />
}

function AuthenticatedApp({ user, onLogout, onUserUpdate }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [today] = useState(() => new Date())
  const location = useLocation()
  const navigate = useNavigate()
  const pageTitle = moduleLabels[location.pathname] || 'Dashboard'
  const sidebarNav = user.role === 'ADMIN' ? navigation : roleNavigation[user.role] || navigation
  const roleLabel = ({ ADMIN: 'Administrator', TEACHER: 'Ustoz', STUDENT: 'O‘quvchi', PARENT: 'Ota-ona', MANAGER: 'Menejer' })[user.role]

  function notify(message, type = 'success') {
    setToast({ message, type })
    window.clearTimeout(window.__emsToastTimer)
    window.__emsToastTimer = window.setTimeout(() => setToast(null), 4200)
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch (error) {
      notify(getErrorMessage(error), 'error')
    } finally {
      onLogout()
      navigate('/login')
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-scrim" aria-label="Menyuni yopish" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand"><span className="brand-mark"><GraduationCap size={22} /></span><span>Edu<span className="brand-accent">Flow</span></span></div>
        <div className="workspace-switch"><span className="workspace-avatar">E</span><span className="workspace-copy"><strong>EduFlow markazi</strong><small>Taʼlim markazi</small></span><ChevronDown size={15} /></div>
        <div className="nav-caption">ASOSIY MENYU</div>
        <nav className="side-nav">{sidebarNav.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}><Icon size={18} /><span>{label}</span>{path === '/' && <span className="nav-active-dot" />}</NavLink>)}</nav>
        <div className="nav-caption operations-caption">O‘QUV JARAYONI</div>
        {user.role === 'ADMIN' && <nav className="side-nav">{extraNavigation.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}><Icon size={18} /><span>{label}</span></NavLink>)}</nav>}
        <div className="sidebar-bottom">
          <div className="upgrade-card"><span className="upgrade-icon"><GraduationCap size={17} /></span><strong>Yaxshi taʼlim —</strong><span>yaxshi boshqaruvdan boshlanadi.</span></div>
          <div className="sidebar-user"><span className="user-avatar">{user.fullName?.slice(0, 1).toUpperCase() || 'A'}</span><span className="user-copy"><strong>{user.fullName}</strong><small>{roleLabel}</small></span><button className="icon-button user-logout" title="Tizimdan chiqish" aria-label="Tizimdan chiqish" onClick={logout}><LogOut size={17} /></button></div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div className="topbar-title"><button className="icon-button mobile-menu" aria-label="Menyuni ochish" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button><div><span className="breadcrumb">BOSHQARUV PANELI <span>/</span></span><h1>{pageTitle}</h1></div></div><div className="topbar-actions"><span className="current-date">{new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' }).format(today)}</span><button className="icon-button notification-button" aria-label="Bildirishnomalar" onClick={() => notify('Yangi bildirishnomalar mavjud emas.')}><Bell size={18} /><i /></button><span className="topbar-divider" /><div className="topbar-profile"><span className="user-avatar">{user.fullName?.slice(0, 1).toUpperCase() || 'A'}</span><span><strong>{user.fullName}</strong><small>{roleLabel}</small></span></div></div></header>
        <div className="page-content"><Suspense fallback={<div className="page-loading"><span className="spinner" /> Sahifa yuklanmoqda…</div>}><Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="/parents/children" element={<RoleRoute role={user.role} allowedPath="/parents/children"><Dashboard user={user} /></RoleRoute>} />
          <Route path="/analytics" element={<RoleRoute role={user.role} allowedPath="/analytics"><AnalyticsPage /></RoleRoute>} />
          <Route path="/settings" element={<RoleRoute role={user.role} allowedPath="/settings"><SettingsPage user={user} onUpdated={onUserUpdate} /></RoleRoute>} />
          {['teachers', 'courses', 'students', 'parents', 'managers', 'groups', 'payments', 'enrollments', 'lessons', 'attendances', 'grades', 'homework', 'homework-submissions', 'tests', 'notifications'].map((resource) => <Route key={resource} path={`/${resource}`} element={<RoleRoute role={user.role} allowedPath={`/${resource}`}><ResourcePage resource={resource} notify={notify} /></RoleRoute>} />)}
        </Routes></Suspense></div>
        <footer className="app-footer"><span>© {today.getFullYear()} EduFlow</span><span>Taʼlim markazingiz uchun boshqaruv platformasi</span></footer>
      </main>
      {toast && <div role="status" className={`toast toast-${toast.type}`}><span className="toast-indicator" />{toast.message}<button className="icon-button" aria-label="Xabarni yopish" onClick={() => setToast(null)}><X size={16} /></button></div>}
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [startupError, setStartupError] = useState('')
  const [checking, setChecking] = useState(true)

  async function checkSession() {
    try {
      const { data } = await api.get('/auth/me')
      setUser(data.user)
    } catch (error) {
      setUser(null)
      if (error.response?.status !== 401) setStartupError(getErrorMessage(error))
      try {
        const { data } = await api.get('/auth/status')
        setSetupRequired(data.setupRequired)
      } catch (statusError) {
        setStartupError(getErrorMessage(statusError))
      }
    } finally {
      setChecking(false)
    }
  }

  async function retrySession() {
    setChecking(true)
    setStartupError('')
    await checkSession()
  }

  useEffect(() => { checkSession() }, [])

  if (checking) return <div className="boot-screen"><span className="spinner" /><span>EduFlow yuklanmoqda…</span></div>

  return user
    ? <AuthenticatedApp user={user} onLogout={() => setUser(null)} onUserUpdate={setUser} />
    : <Login setupRequired={setupRequired} onAuthenticated={(authenticatedUser) => setUser(authenticatedUser)} startupError={startupError} onRetry={retrySession} />
}
