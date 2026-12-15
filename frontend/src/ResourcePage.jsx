import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Edit3, Filter, Info, Plus, Search, Trash2 } from 'lucide-react'
import api, { getErrorMessage } from './api'

const currency = new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 })

const modules = {
  teachers: {
    title: 'Ustozlar', singular: 'ustoz', description: 'Ustozlar ro‘yxati va ularning maʼlumotlarini boshqaring.',
    columns: [['user.fullName', 'USTOZ'], ['bio', 'MUTAXASSISLIK'], ['user.phone', 'TELEFON'], ['salary', 'MAOSH', 'money'], ['isActive', 'HOLATI', 'teacherStatus']],
    statusFilter: true,
    fields: [
      ['fullName', 'To‘liq ism', 'text', { required: true }], ['email', 'Email manzil', 'email', { required: true }],
      ['password', 'Parol', 'password', { required: true, createOnly: true }], ['phone', 'Telefon', 'tel'],
      ['bio', 'Mutaxassisligi', 'text'], ['salary', 'Oylik maosh (so‘m)', 'number'],
      ['isActive', 'Ish holati', 'select', { options: [['true', 'Faol'], ['false', 'Faol emas']] }],
    ],
  },
  students: {
    title: 'O‘quvchilar', singular: 'o‘quvchi', description: 'O‘quvchilar profili, ota-onalari va aloqa maʼlumotlari.',
    columns: [['user.fullName', 'O‘QUVCHI'], ['user.phone', 'TELEFON'], ['parentLinks', 'OTA-ONA', 'parents'], ['enrollments', 'GURUHLAR', 'studentGroups'], ['enrollments', 'O‘QISH HOLATI', 'studentStatus']],
    statusFilter: true,
    fields: [
      ['fullName', 'To‘liq ism', 'text', { required: true }], ['email', 'Email manzil', 'email', { required: true }],
      ['password', 'Parol', 'password', { required: true, createOnly: true }], ['phone', 'Telefon', 'tel'],
      ['birthDate', 'Tug‘ilgan sana', 'date'], ['address', 'Yashash manzili', 'text'],
      ['parentIds', 'Ota-onalar', 'multi', { endpoint: 'parents', label: 'user.fullName' }],
    ],
  },
  parents: {
    title: 'Ota-onalar', singular: 'ota-ona', description: 'Ota-onalar profili va ular bilan bog‘langan o‘quvchilar.',
    columns: [['user.fullName', 'OTA-ONA'], ['user.email', 'EMAIL'], ['user.phone', 'TELEFON'], ['studentLinks', 'FARZANDLAR', 'childrenLinks']],
    fields: [
      ['fullName', 'To‘liq ism', 'text', { required: true }], ['email', 'Email manzil', 'email', { required: true }],
      ['password', 'Parol', 'password', { required: true, createOnly: true }], ['phone', 'Telefon', 'tel'],
      ['studentIds', 'Farzandlar', 'multi', { endpoint: 'students', label: 'user.fullName' }],
    ],
  },
  courses: {
    title: 'Kurslar', singular: 'kurs', description: 'Kurslar, narxlar va o‘qish davomiyligi.',
    columns: [['name', 'KURS NOMI'], ['description', 'TAʼRIF'], ['price', 'OYLIK NARX', 'money'], ['duration', 'DAVOMIYLIGI', 'durationMonths'], ['_count.groups', 'GURUHLAR']],
    fields: [['name', 'Kurs nomi', 'text', { required: true }], ['description', 'Kurs haqida', 'textarea'], ['price', 'Oylik narx (so‘m)', 'number', { required: true }], ['duration', 'Davomiyligi (oy)', 'number', { required: true }]],
  },
  groups: {
    title: 'Guruhlar', singular: 'guruh', description: 'Guruhlar, kurslar va ustozlar taqsimotini boshqaring.',
    columns: [['name', 'GURUH'], ['course.name', 'KURS'], ['teacher.user.fullName', 'USTOZ'], ['_count.enrollments', 'O‘QUVCHILAR'], ['status', 'HOLATI', 'status']],
    statusFilter: true,
    fields: [
      ['name', 'Guruh nomi', 'text', { required: true }], ['courseId', 'Kurs', 'select', { required: true, endpoint: 'courses', label: 'name' }],
      ['teacherId', 'Ustoz', 'select', { required: true, endpoint: 'teachers', label: 'user.fullName' }],
      ['capacity', 'Sig‘im (o‘quvchi)', 'number', { required: true }], ['status', 'Holati', 'select', { options: [['ACTIVE', 'Faol'], ['INACTIVE', 'Faol emas'], ['COMPLETED', 'Yakunlangan']] }],
      ['startDate', 'Boshlanish sanasi', 'date'], ['endDate', 'Tugash sanasi', 'date'],
    ],
  },
  enrollments: {
    title: 'Yozilishlar', singular: 'yozilish', description: 'O‘quvchilarning guruhlarga yozilishlarini boshqaring.',
    columns: [['student.user.fullName', 'O‘QUVCHI'], ['group.name', 'GURUH'], ['group.course.name', 'KURS'], ['joinedAt', 'SANA', 'date'], ['status', 'HOLATI', 'status']],
    statusFilter: true,
    fields: [
      ['studentId', 'O‘quvchi', 'select', { required: true, endpoint: 'students', label: 'user.fullName' }],
      ['groupId', 'Guruh', 'select', { required: true, endpoint: 'groups', label: 'name' }],
      ['status', 'Holati', 'select', { options: [['ACTIVE', 'Faol'], ['COMPLETED', 'Yakunlangan'], ['CANCELLED', 'Bekor qilingan']] }],
    ],
  },
  lessons: {
    title: 'Darslar', singular: 'dars', description: 'Dars jadvali va o‘tiladigan mavzular.',
    columns: [['group.name', 'GURUH'], ['topic', 'MAVZU'], ['startsAt', 'BOSHLANISH', 'dateTime'], ['endsAt', 'TUGASH', 'dateTime'], ['_count.attendances', 'DAVOMAT']],
    fields: [
      ['groupId', 'Guruh', 'select', { required: true, endpoint: 'groups', label: 'name' }], ['topic', 'Dars mavzusi', 'text'],
      ['startsAt', 'Boshlanish vaqti', 'datetime-local', { required: true }], ['endsAt', 'Tugash vaqti', 'datetime-local', { required: true }],
    ],
  },
  attendances: {
    title: 'Davomat', singular: 'davomat yozuvi', description: 'Darslar bo‘yicha qatnashuvni kuzatib boring.',
    columns: [['student.user.fullName', 'O‘QUVCHI'], ['lesson.group.name', 'GURUH'], ['lesson.topic', 'MAVZU'], ['status', 'HOLATI', 'status'], ['note', 'IZOH']],
    statusFilter: true,
    fields: [
      ['studentId', 'O‘quvchi', 'select', { required: true, endpoint: 'students', label: 'user.fullName' }],
      ['lessonId', 'Dars', 'select', { required: true, endpoint: 'lessons', label: 'topic' }],
      ['status', 'Holati', 'select', { options: [['PRESENT', 'Keldi'], ['ABSENT', 'Kelmadi'], ['LATE', 'Kechikdi']] }],
      ['note', 'Izoh', 'textarea'],
    ],
  },
  payments: {
    title: 'To‘lovlar', singular: 'to‘lov', description: 'To‘lovlar, tushumlar va kutilayotgan qarzdorlik.',
    columns: [['student.user.fullName', 'O‘QUVCHI'], ['enrollment.group.name', 'GURUH'], ['amount', 'SUMMA', 'money'], ['method', 'USUL', 'method'], ['status', 'HOLATI', 'status'], ['paidAt', 'SANA', 'date']],
    statusFilter: true,
    fields: [
      ['studentId', 'O‘quvchi', 'select', { required: true, endpoint: 'students', label: 'user.fullName' }],
      ['enrollmentId', 'Yozilish (ixtiyoriy)', 'select', { endpoint: 'enrollments', label: 'id', optional: true }],
      ['amount', 'Summa (so‘m)', 'number', { required: true }], ['method', 'To‘lov usuli', 'select', { required: true, options: [['CASH', 'Naqd'], ['CARD', 'Karta'], ['BANK', 'Bank o‘tkazmasi']] }],
      ['status', 'Holati', 'select', { options: [['PAID', 'To‘langan'], ['PENDING', 'Kutilmoqda'], ['CANCELLED', 'Bekor qilingan']] }],
      ['paidAt', 'To‘langan sana', 'date'], ['description', 'Izoh', 'textarea'],
    ],
  },
  managers: {
    title: 'Menejerlar', singular: 'menejer', description: 'Tizim menejerlari va ularning ruxsat holati.',
    columns: [['user.fullName', 'MENEJER'], ['user.email', 'EMAIL'], ['department', 'BO‘LIM'], ['isActive', 'HOLATI', 'status']],
    statusFilter: true,
    fields: [
      ['fullName', 'To‘liq ism', 'text', { required: true }], ['email', 'Email', 'email', { required: true }],
      ['password', 'Parol', 'password', { required: true, createOnly: true }], ['phone', 'Telefon', 'tel'],
      ['department', 'Bo‘lim', 'text'], ['isActive', 'Holati', 'select', { options: [['true', 'Faol'], ['false', 'Faol emas']] }],
    ],
  },
  grades: {
    title: 'Baholar', singular: 'baho', description: 'O‘quvchilar baholari va izohlari.',
    columns: [['student.user.fullName', 'O‘QUVCHI'], ['lesson.group.name', 'GURUH'], ['teacher.user.fullName', 'USTOZ'], ['value', 'BAHO'], ['gradedAt', 'SANA', 'date']],
    fields: [
      ['studentId', 'O‘quvchi', 'select', { required: true, endpoint: 'students', label: 'user.fullName' }],
      ['lessonId', 'Dars', 'select', { required: true, endpoint: 'lessons', label: 'topic' }],
      ['teacherId', 'Ustoz', 'select', { required: true, endpoint: 'teachers', label: 'user.fullName' }],
      ['value', 'Baho', 'number', { required: true }], ['comment', 'Izoh', 'textarea'],
    ],
  },
  homework: {
    title: 'Uyga vazifalar', singular: 'uyga vazifa', description: 'Uyga vazifalar va topshirilgan ishlar.',
    columns: [['title', 'Vazifa'], ['lesson.group.name', 'GURUH'], ['dueAt', 'Muddat', 'date'], ['status', 'HOLATI', 'status'], ['_count.submissions', 'TOPSHIRIQLAR']],
    statusFilter: true,
    fields: [
      ['lessonId', 'Dars', 'select', { required: true, endpoint: 'lessons', label: 'topic' }],
      ['teacherId', 'Ustoz', 'select', { required: true, endpoint: 'teachers', label: 'user.fullName' }],
      ['title', 'Vazifa nomi', 'text', { required: true }], ['description', 'Tavsif', 'textarea'],
      ['dueAt', 'Topshirish muddati', 'datetime-local', { required: true }],
      ['status', 'Holati', 'select', { options: [['DRAFT', 'Qoralama'], ['PUBLISHED', 'Faol'], ['CLOSED', 'Yopilgan']] }],
    ],
  },
  'homework-submissions': {
    title: 'Vazifa topshirig‘i', singular: 'topshiriq', description: 'O‘quvchilar topshirgan uyga vazifalar.',
    columns: [['student.user.fullName', 'O‘QUVCHI'], ['homework.title', 'VAZIFA'], ['status', 'HOLATI', 'status'], ['score', 'BAHO'], ['submittedAt', 'TOPSHIRILGAN', 'date']],
    statusFilter: true,
    fields: [
      ['homeworkId', 'Vazifa', 'select', { required: true, endpoint: 'homework', label: 'title' }],
      ['studentId', 'O‘quvchi', 'select', { required: true, endpoint: 'students', label: 'user.fullName' }],
      ['content', 'Matn', 'textarea'], ['attachmentUrl', 'Fayl havolasi', 'url'],
      ['status', 'Holati', 'select', { options: [['SUBMITTED', 'Topshirilgan'], ['REVIEWED', 'Tekshirilgan'], ['REVISION', 'Qayta ishlab chiqish']] }],
      ['score', 'Baho', 'number'], ['feedback', 'Izoh', 'textarea'],
    ],
  },
  tests: {
    title: 'Testlar', singular: 'test', description: 'Onlayn testlar va natijalari.',
    columns: [['title', 'TEST NOMI'], ['group.name', 'GURUH'], ['durationMin', 'DAVOMIYLIGI', 'duration'], ['status', 'HOLATI', 'status'], ['_count.attempts', 'URINISHLAR']],
    statusFilter: true,
    fields: [
      ['title', 'Test nomi', 'text', { required: true }], ['description', 'Tavsif', 'textarea'],
      ['groupId', 'Guruh', 'select', { required: true, endpoint: 'groups', label: 'name' }],
      ['teacherId', 'Ustoz', 'select', { required: true, endpoint: 'teachers', label: 'user.fullName' }],
      ['startsAt', 'Boshlanish vaqti', 'datetime-local'], ['endsAt', 'Tugash vaqti', 'datetime-local'],
      ['durationMin', 'Davomiylik (daqiqa)', 'number', { required: true }],
      ['status', 'Holati', 'select', { options: [['DRAFT', 'Qoralama'], ['PUBLISHED', 'Faol'], ['CLOSED', 'Yopilgan']] }],
    ],
  },
  notifications: {
    title: 'Bildirishnomalar', singular: 'bildirishnoma', description: 'Tizim va Telegram bildirishnomalari.',
    columns: [['title', 'NOMI'], ['body', 'MATNI'], ['type', 'TURI'], ['channel', 'KANAL'], ['isRead', 'HOLATI', 'readStatus']],
    fields: [
      ['userId', 'Foydalanuvchi', 'select', { required: true, endpoint: 'users', label: 'fullName' }],
      ['title', 'Sarlavha', 'text', { required: true }], ['body', 'Xabar', 'textarea', { required: true }],
      ['type', 'Turi', 'select', { options: [['SYSTEM', 'Tizim'], ['ATTENDANCE', 'Davomat'], ['HOMEWORK', 'Uyga vazifa'], ['TEST', 'Test'], ['PAYMENT', 'To‘lov'], ['SCHEDULE', 'Dars jadvali']] }],
      ['channel', 'Kanal', 'select', { options: [['IN_APP', 'Ilova'], ['TELEGRAM', 'Telegram']] }],
    ],
  },
}

function getValue(item, path) {
  return path.split('.').reduce((value, part) => value?.[part], item)
}

function resourceDurationLabel(value) {
  return `${value} daqiqa`
}

function displayValue(value, kind) {
  if (value === undefined || value === null || value === '') return '—'
  if (kind === 'money') return currency.format(Number(value))
  if (kind === 'duration') return resourceDurationLabel(value)
  if (kind === 'durationMonths') return `${value} oy`
  if (kind === 'date') return new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
  if (kind === 'dateTime') return new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
  if (kind === 'children') return value.map((child) => child.user?.fullName).filter(Boolean).join(', ') || '—'
  if (kind === 'childrenLinks') return value.map((link) => link.student?.user?.fullName).filter(Boolean).join(', ') || '—'
  if (kind === 'parents') return value.map((link) => link.parent?.user?.fullName).filter(Boolean).join(', ') || '—'
  if (kind === 'studentGroups') return value.map((enrollment) => enrollment.group?.name).filter(Boolean).join(', ') || '—'
  if (kind === 'studentStatus') {
    const active = value.some((enrollment) => enrollment.status === 'ACTIVE')
    return <span className={`status-badge ${active ? 'active' : 'inactive'}`}>{active ? 'Faol' : 'Guruhsiz'}</span>
  }
  if (kind === 'teacherStatus') return <span className={`status-badge ${value ? 'active' : 'inactive'}`}>{value ? 'Faol' : 'Faol emas'}</span>
  if (kind === 'status') {
    const labels = { PAID: 'To‘langan', PENDING: 'Kutilmoqda', CANCELLED: 'Bekor qilingan', ACTIVE: 'Faol', INACTIVE: 'Faol emas', COMPLETED: 'Yakunlangan', PRESENT: 'Keldi', ABSENT: 'Kelmadi', LATE: 'Kechikdi', DRAFT: 'Qoralama', PUBLISHED: 'Faol', CLOSED: 'Yopilgan', SUBMITTED: 'Topshirilgan', REVIEWED: 'Tekshirilgan', REVISION: 'Qayta ishlab chiqish' }
    return <span className={`status-badge ${String(value).toLowerCase()}`}>{labels[value] || value}</span>
  }
  if (kind === 'method') return ({ CASH: 'Naqd', CARD: 'Karta', BANK: 'Bank' })[value] || value
  if (kind === 'readStatus') return <span className={`status-badge ${value ? 'completed' : 'pending'}`}>{value ? 'O‘qilgan' : 'Yangi'}</span>
  return String(value)
}

function emptyForm(fields) {
  return Object.fromEntries(fields.map(([key, _label, _type]) => [key, key === 'capacity' ? '15' : '']))
}

function FormField({ field, value, options, onChange, editing }) {
  const [name, label, type, config = {}] = field
  if (config.createOnly && editing) return null
  if (type === 'textarea') return <label className="field-label form-field">{label}<textarea value={value || ''} rows="3" onChange={(event) => onChange(name, event.target.value)} required={config.required} /></label>
  if (type === 'select') {
    const choices = config.options || options
    return <label className="field-label form-field">{label}<span className="select-wrap"><select value={value || ''} onChange={(event) => onChange(name, event.target.value)} required={config.required}><option value="">{config.required ? 'Tanlang…' : 'Tanlanmagan'}</option>{choices.map((option) => config.options ? <option key={option[0]} value={option[0]}>{option[1]}</option> : <option key={option.id} value={option.id}>{option.label}</option>)}</select><ChevronDown size={16} /></span></label>
  }
  if (type === 'multi') return <label className="field-label form-field">{label}<select multiple value={value || []} onChange={(event) => onChange(name, Array.from(event.target.selectedOptions, (option) => option.value))}>{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select><small className="field-hint">Bir nechta tanlash uchun Ctrl (Mac’da ⌘) tugmasini bosib turing.</small></label>
  return <label className="field-label form-field">{label}<input type={type} required={config.required} min={type === 'number' ? '0' : undefined} step={type === 'number' ? 'any' : undefined} minLength={type === 'password' ? '8' : undefined} value={value || ''} onChange={(event) => onChange(name, event.target.value)} /></label>
}

function DetailModal({ resource, item, onClose }) {
  const details = []
  if (item.user) {
    details.push(['Ism', item.user.fullName], ['Email', item.user.email], ['Telefon', item.user.phone || '—'])
  }
  if (resource === 'teachers') {
    details.push(['Mutaxassisligi', item.bio || '—'], ['Ish haqi', item.salary ? currency.format(Number(item.salary)) : '—'], ['Ish holati', item.isActive ? 'Faol' : 'Faol emas'])
  } else if (resource === 'students') {
    const debt = item.payments.filter((payment) => payment.status === 'PENDING').reduce((total, payment) => total + Number(payment.amount), 0)
    details.push(['Tug‘ilgan sana', item.birthDate ? displayValue(item.birthDate, 'date') : '—'], ['Manzil', item.address || '—'], ['Qarzdorlik', currency.format(debt)])
  } else if (resource === 'parents') {
    details.push(['Farzandlar soni', String(item.studentLinks.length)])
  } else if (resource === 'courses') {
    details.push(['Narxi', currency.format(Number(item.price))], ['Davomiyligi', `${item.duration} oy`], ['Tavsifi', item.description || '—'])
  } else if (resource === 'groups') {
    details.push(['Kurs', item.course?.name || '—'], ['Ustoz', item.teacher?.user?.fullName || '—'], ['Sig‘im', `${item._count?.enrollments || 0} / ${item.capacity}`], ['Holati', item.status])
  } else if (resource === 'payments') {
    details.push(['O‘quvchi', item.student?.user?.fullName || '—'], ['Summa', currency.format(Number(item.amount))], ['To‘lov usuli', ({ CASH: 'Naqd', CARD: 'Karta', BANK: 'Bank' })[item.method]], ['Holati', item.status], ['Sana', displayValue(item.paidAt || item.createdAt, 'date')], ['Izoh', item.description || '—'])
  }
  const children = resource === 'parents' ? item.studentLinks.map((link) => link.student) : []
  const groups = resource === 'teachers' ? item.groups : resource === 'students' ? item.enrollments.map((entry) => ({ ...entry.group, enrollmentStatus: entry.status })) : resource === 'courses' ? item.groups : []
  const payments = resource === 'students' ? item.payments : []

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal-card detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div className="modal-heading"><div><span className="eyebrow muted-eyebrow">BATAFSIL MAʼLUMOT</span><h2 id="detail-title">{item.user?.fullName || item.name || `#${item.id}`}</h2></div><button type="button" className="icon-button close-modal" aria-label="Yopish" onClick={onClose}>×</button></div><div className="detail-content"><div className="detail-grid">{details.map(([label, value]) => <div className="detail-item" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {groups.length > 0 && <div className="detail-section"><h3>{resource === 'teachers' ? 'Biriktirilgan guruhlar va kurslar' : resource === 'courses' ? 'Ushbu kursdagi guruhlar' : 'Guruhga yozilishlar'}</h3>{groups.map((group) => <div className="detail-list-row" key={group.id}><strong>{group.name}</strong><span>{resource === 'teachers' ? group.course?.name : group.enrollmentStatus || group.status || group.course?.name}</span></div>)}</div>}
    {children.length > 0 && <div className="detail-section"><h3>Farzandlari va to‘lovlari</h3>{children.map((child) => {
      const debt = child.payments?.filter((payment) => payment.status === 'PENDING').reduce((total, payment) => total + Number(payment.amount), 0) || 0
      return <div className="detail-list-row" key={child.id}><strong>{child.user?.fullName}</strong><span>{child.payments?.length || 0} ta to‘lov · Qarzdorlik {currency.format(debt)}</span></div>
    })}</div>}
    {payments.length > 0 && <div className="detail-section"><h3>To‘lovlar tarixi</h3>{payments.map((payment) => <div className="detail-list-row" key={payment.id}><strong>{currency.format(Number(payment.amount))}</strong><span>{displayValue(payment.createdAt, 'date')} · {payment.status === 'PAID' ? 'To‘langan' : payment.status === 'PENDING' ? 'Kutilmoqda' : 'Bekor qilingan'}</span></div>)}</div>}
    {resource === 'students' && item.parentLinks?.length > 0 && <div className="detail-section"><h3>Ota-onalari</h3>{item.parentLinks.map((link) => <div className="detail-list-row" key={link.parentId}><strong>{link.parent?.user?.fullName}</strong><span>Ota-ona</span></div>)}</div>}
    {resource === 'groups' && item.enrollments?.length > 0 && <div className="detail-section"><h3>Guruh o‘quvchilari</h3>{item.enrollments.map((enrollment) => <div className="detail-list-row" key={enrollment.id}><strong>{enrollment.student?.user?.fullName}</strong><span>{enrollment.status}</span></div>)}</div>}
    {resource === 'groups' && item.lessons?.length > 0 && <div className="detail-section"><h3>Dars jadvali</h3>{item.lessons.map((lesson) => <div className="detail-list-row" key={lesson.id}><strong>{lesson.topic || 'Dars'}</strong><span>{displayValue(lesson.startsAt, 'dateTime')}</span></div>)}</div>}
    </div></section></div>
}

export default function ResourcePage({ resource, notify }) {
  const config = modules[resource]
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loadError, setLoadError] = useState('')
  const [loadedRequest, setLoadedRequest] = useState('')
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(emptyForm(config.fields))
  const [referenceOptions, setReferenceOptions] = useState({})
  const [saving, setSaving] = useState(false)
  const [detailItem, setDetailItem] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const requestKey = `${resource}:${page}:${search}:${status}:${reloadKey}`
  const loading = loadedRequest !== requestKey

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchText); setPage(1) }, 250)
    return () => clearTimeout(timer)
  }, [searchText])

  useEffect(() => {
    let active = true
    const params = { page, limit: 10 }
    if (search) params.search = search
    if (status) params.status = status
    api.get(`/${resource}`, { params })
      .then(({ data }) => {
        if (active) {
          setItems(data.items)
          setPagination(data.pagination)
          setLoadError('')
          setLoadedRequest(requestKey)
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getErrorMessage(error))
          setLoadedRequest(requestKey)
        }
      })
    return () => { active = false }
  }, [resource, page, search, status, reloadKey, requestKey])

  const referenceFields = useMemo(() => config.fields.filter((field) => field[3]?.endpoint), [config.fields])
  const statusOptions = resource === 'teachers' || resource === 'students'
    ? [['ACTIVE', resource === 'teachers' ? 'Faol' : 'Faol o‘qiydi'], ['INACTIVE', resource === 'teachers' ? 'Faol emas' : 'Guruhsiz']]
    : resource === 'groups'
      ? [['ACTIVE', 'Faol'], ['INACTIVE', 'Faol emas'], ['COMPLETED', 'Yakunlangan']]
      : resource === 'enrollments'
        ? [['ACTIVE', 'Faol'], ['COMPLETED', 'Yakunlangan'], ['CANCELLED', 'Bekor qilingan']]
        : resource === 'attendances'
          ? [['PRESENT', 'Keldi'], ['ABSENT', 'Kelmadi'], ['LATE', 'Kechikdi']]
          : [['PAID', 'To‘langan'], ['PENDING', 'Kutilmoqda'], ['CANCELLED', 'Bekor qilingan']]

  async function openModal(item = null) {
    setModal(item ? 'edit' : 'create')
    setForm({ ...emptyForm(config.fields), ...(item ? { id: item.id, ...Object.fromEntries(config.fields.map(([key]) => {
      if (key === 'parentIds') return [key, item.parentLinks?.map((link) => String(link.parentId)) || []]
      if (key === 'studentIds') return [key, item.studentLinks?.map((link) => String(link.studentId)) || []]
      const value = item[key]
      if (value instanceof Date || (typeof value === 'string' && key.toLowerCase().includes('date') || typeof value === 'string' && key.toLowerCase().includes('at'))) {
        const date = new Date(value)
        if (!Number.isNaN(date.getTime())) return [key, key.endsWith('At') ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : date.toISOString().slice(0, 10)]
      }
      return [key, value === null || value === undefined ? '' : String(value)]
    })) } : {}) })
    try {
      const endpoints = [...new Set(referenceFields.map((field) => field[3].endpoint))]
      const results = await Promise.all(endpoints.map((endpoint) => api.get(`/${endpoint}`, { params: { limit: 100 } })))
      const options = Object.fromEntries(endpoints.map((endpoint, index) => {
        const data = results[index].data.items.map((entry) => ({
          id: String(entry.id),
          label: getValue(entry, referenceFields.find((field) => field[3].endpoint === endpoint)?.[3].label || 'id') || `#${entry.id}`,
        }))
        return [endpoint, data]
      }))
      setReferenceOptions(options)
    } catch (error) {
      setModal(null)
      notify(getErrorMessage(error), 'error')
    }
  }

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    const body = {}
    for (const [name, , type, fieldConfig = {}] of config.fields) {
      let value = form[name]
      if (fieldConfig.createOnly && modal === 'edit' && !value) continue
      if ((type === 'password') && modal === 'edit' && !value) continue
      if (value === '' || value === null || value === undefined) {
        if (fieldConfig.optional || !fieldConfig.required) continue
        body[name] = value
      } else if (type === 'number' || type === 'select' && !fieldConfig.options) {
        body[name] = Number(value)
      } else if (type === 'multi') {
        body[name] = value.map(Number)
      } else if (type === 'date' || type === 'datetime-local') {
        body[name] = new Date(value).toISOString()
      } else {
        body[name] = value
      }
    }
    try {
      if (modal === 'edit') await api.put(`/${resource}/${form.id}`, body)
      else await api.post(`/${resource}`, body)
      setModal(null)
      notify(`${config.singular[0].toUpperCase()}${config.singular.slice(1)} muvaffaqiyatli ${modal === 'edit' ? 'yangilandi' : 'qo‘shildi'}.`)
      const { data } = await api.get(`/${resource}`, { params: { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) } })
      setItems(data.items)
      setPagination(data.pagination)
    } catch (error) {
      notify(getErrorMessage(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function remove(item) {
    const label = config.columns[0] ? getValue(item, config.columns[0][0]) : `#${item.id}`
    if (!window.confirm(`“${label || config.singular}” maʼlumotini o‘chirmoqchimisiz? Bu amalni qaytarib bo‘lmaydi.`)) return
    try {
      await api.delete(`/${resource}/${item.id}`)
      notify('Maʼlumot muvaffaqiyatli o‘chirildi.')
      if (items.length === 1 && page > 1) setPage(page - 1)
      else {
        const { data } = await api.get(`/${resource}`, { params: { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) } })
        setItems(data.items)
        setPagination(data.pagination)
      }
    } catch (error) {
      notify(getErrorMessage(error), 'error')
    }
  }

  async function showDetails(item) {
    setDetailLoading(true)
    try {
      const { data } = await api.get(`/${resource}/${item.id}`)
      setDetailItem(data.item)
    } catch (error) {
      notify(getErrorMessage(error), 'error')
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div className="resource-content">
      <div className="resource-intro"><div><h2>{config.title}</h2><p>{config.description}</p></div><button className="primary-button add-button" onClick={() => openModal()}><Plus size={17} /> Yangi qo‘shish</button></div>
      <section className="panel resource-panel">
        <div className="resource-toolbar">
          <div className="resource-result">{pagination.total} ta yozuv</div>
          <div className="toolbar-controls">
            <label className="search-box"><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Qidirish..." aria-label="Qidirish" /></label>
            {config.statusFilter && <label className="filter-box"><Filter size={15} /><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} aria-label="Holat bo‘yicha filtrlash"><option value="">Barcha holatlar</option>{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={15} /></label>}
          </div>
        </div>
        {loading ? <div className="table-loading"><span className="spinner" /> Maʼlumotlar yuklanmoqda…</div>
          : loadError ? <div className="error-state table-error"><div><h3>Maʼlumotlarni yuklab bo‘lmadi</h3><p>{loadError}</p><button className="secondary-button" onClick={() => setReloadKey((current) => current + 1)}>Qayta urinish</button></div></div>
            : items.length ? <>
              <div className="table-scroll"><table><thead><tr>{config.columns.map(([, title]) => <th key={title}>{title}</th>)}<th className="actions-heading">AMALLAR</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}>{config.columns.map(([key, , kind]) => <td key={key}>{displayValue(getValue(item, key), kind)}</td>)}<td><div className="row-actions"><button className="icon-button row-detail" title="Batafsil" aria-label="Batafsil" disabled={detailLoading} onClick={() => showDetails(item)}><Info size={16} /></button><button className="icon-button row-edit" title="Tahrirlash" aria-label="Tahrirlash" onClick={() => openModal(item)}><Edit3 size={16} /></button><button className="icon-button row-delete" title="O‘chirish" aria-label="O‘chirish" onClick={() => remove(item)}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div>
              <div className="pagination"><span>{pagination.total ? `${(page - 1) * 10 + 1}–${Math.min(page * 10, pagination.total)} / ${pagination.total}` : '0 ta'}</span><div><button className="icon-button" disabled={page <= 1} aria-label="Oldingi sahifa" onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button><span className="page-number">{page} / {Math.max(pagination.pages, 1)}</span><button className="icon-button" disabled={page >= pagination.pages} aria-label="Keyingi sahifa" onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button></div></div>
            </> : <div className="empty-state"><span className="empty-icon"><Search size={20} /></span><strong>{search || status ? 'Natija topilmadi' : 'Hozircha maʼlumot yo‘q'}</strong><span>{search || status ? 'Qidiruv yoki filtrni o‘zgartirib ko‘ring.' : 'Birinchi yozuvni qo‘shish uchun yuqoridagi tugmadan foydalaning.'}</span>{!search && !status && <button className="secondary-button" onClick={() => openModal()}><Plus size={16} /> {config.singular} qo‘shish</button>}</div>}
      </section>
      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null) }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="eyebrow muted-eyebrow">{modal === 'edit' ? 'MAʼLUMOTNI TAHRIRLASH' : 'YANGI MAʼLUMOT'}</span><h2 id="modal-title">{modal === 'edit' ? `${config.title} maʼlumotini yangilash` : `Yangi ${config.singular} qo‘shish`}</h2></div><button type="button" className="icon-button close-modal" aria-label="Yopish" onClick={() => setModal(null)}>×</button></div><form onSubmit={save}><div className="form-grid">{config.fields.map((field) => <FormField key={field[0]} field={field} value={form[field[0]]} options={referenceOptions[field[3]?.endpoint] || []} onChange={setField} editing={modal === 'edit'} />)}</div><div className="modal-footer"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Bekor qilish</button><button type="submit" className="primary-button" disabled={saving}>{saving ? 'Saqlanmoqda…' : modal === 'edit' ? 'O‘zgarishlarni saqlash' : 'Saqlash'}</button></div></form></section></div>}
      {detailItem && <DetailModal resource={resource} item={detailItem} onClose={() => setDetailItem(null)} />}
    </div>
  )
}
