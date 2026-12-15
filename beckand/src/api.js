const express = require('express')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const ExcelJS = require('exceljs')
const { rateLimit } = require('express-rate-limit')
const { z } = require('zod')

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.string().optional(),
})

const id = z.coerce.number().int().positive()
const booleanField = z.preprocess((value) => {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}, z.boolean())
const optionalText = z.string().trim().max(2000).optional().nullable()
const userFields = {
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional().nullable(),
  password: z.string().min(8).max(100),
}
const userUpdateFields = {
  ...userFields,
  password: z.string().min(8).max(100).optional(),
  fullName: userFields.fullName.optional(),
  email: userFields.email.optional(),
}
const profileSchema = (fields) => z.object({ ...userFields, ...fields })
const profileUpdateSchema = (fields) =>
  z.object({ ...userUpdateFields, ...fields }).partial()

const resources = {
  teachers: {
    model: 'teacher',
    search: [{ user: { fullName: { contains: '', mode: 'insensitive' } } }],
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
      groups: { include: { course: { select: { name: true } } } },
      _count: { select: { groups: true } },
    },
    create: profileSchema({ bio: optionalText, salary: z.coerce.number().min(0).optional().nullable(), isActive: booleanField.optional() }),
    update: profileUpdateSchema({ bio: optionalText, salary: z.coerce.number().min(0).optional().nullable(), isActive: booleanField.optional() }),
    profile: 'teacher',
  },
  students: {
    model: 'student',
    search: [{ user: { fullName: { contains: '', mode: 'insensitive' } } }],
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
      parentLinks: { include: { parent: { include: { user: { select: { fullName: true } } } } } },
      enrollments: { include: { group: { include: { course: { select: { name: true } }, teacher: { include: { user: { select: { fullName: true } } } } } } } },
      payments: { orderBy: { createdAt: 'desc' } },
      _count: { select: { enrollments: true } },
    },
    create: profileSchema({
      birthDate: z.coerce.date().optional().nullable(),
      address: optionalText,
      parentIds: z.array(id).optional(),
    }),
    update: profileUpdateSchema({
      birthDate: z.coerce.date().optional().nullable(),
      address: optionalText,
      parentIds: z.array(id).optional(),
    }),
    profile: 'student',
  },
  parents: {
    model: 'parent',
    search: [{ user: { fullName: { contains: '', mode: 'insensitive' } } }],
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
      studentLinks: { include: { student: { include: { user: { select: { fullName: true } }, payments: { orderBy: { createdAt: 'desc' } } } } } },
    },
    create: profileSchema({ studentIds: z.array(id).optional() }),
    update: profileUpdateSchema({ studentIds: z.array(id).optional() }),
    profile: 'parent',
  },
  courses: {
    model: 'course',
    search: [{ name: { contains: '', mode: 'insensitive' } }],
    include: { groups: { select: { id: true, name: true, status: true } }, _count: { select: { groups: true } } },
    create: z.object({
      name: z.string().trim().min(2).max(120),
      description: optionalText,
      price: z.coerce.number().positive(),
      duration: z.coerce.number().int().positive(),
    }),
    update: z.object({
      name: z.string().trim().min(2).max(120).optional(),
      description: optionalText,
      price: z.coerce.number().positive().optional(),
      duration: z.coerce.number().int().positive().optional(),
    }),
  },
  groups: {
    model: 'group',
    search: [{ name: { contains: '', mode: 'insensitive' } }],
    include: {
      course: { select: { id: true, name: true, price: true } },
      teacher: { include: { user: { select: { fullName: true } } } },
      enrollments: { include: { student: { include: { user: { select: { fullName: true } } } } } },
      lessons: { orderBy: { startsAt: 'asc' } },
      _count: { select: { enrollments: true } },
    },
    create: z.object({
      name: z.string().trim().min(2).max(120),
      courseId: id,
      teacherId: id,
      capacity: z.coerce.number().int().positive().max(500),
      status: z.enum(['ACTIVE', 'INACTIVE', 'COMPLETED']).optional(),
      startDate: z.coerce.date().optional().nullable(),
      endDate: z.coerce.date().optional().nullable(),
    }),
    update: z.object({
      name: z.string().trim().min(2).max(120).optional(),
      courseId: id.optional(),
      teacherId: id.optional(),
      capacity: z.coerce.number().int().positive().max(500).optional(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'COMPLETED']).optional(),
      startDate: z.coerce.date().optional().nullable(),
      endDate: z.coerce.date().optional().nullable(),
    }),
  },
  enrollments: {
    model: 'enrollment',
    search: [
      { student: { user: { fullName: { contains: '', mode: 'insensitive' } } } },
      { group: { name: { contains: '', mode: 'insensitive' } } },
    ],
    include: {
      student: { include: { user: { select: { fullName: true } } } },
      group: { include: { course: { select: { name: true } } } },
    },
    create: z.object({
      studentId: id,
      groupId: id,
      status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']).optional(),
    }),
    update: z.object({
      studentId: id.optional(),
      groupId: id.optional(),
      status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']).optional(),
    }),
  },
  lessons: {
    model: 'lesson',
    search: [{ topic: { contains: '', mode: 'insensitive' } }],
    include: { group: { select: { id: true, name: true } }, _count: { select: { attendances: true } } },
    create: z.object({
      groupId: id,
      topic: optionalText,
      startsAt: z.coerce.date(),
      endsAt: z.coerce.date(),
    }).refine((value) => value.endsAt > value.startsAt, 'Tugash vaqti boshlanishdan keyin bo‘lishi kerak.'),
    update: z.object({
      groupId: id.optional(),
      topic: optionalText,
      startsAt: z.coerce.date().optional(),
      endsAt: z.coerce.date().optional(),
    }),
  },
  attendances: {
    model: 'attendance',
    search: [{ student: { user: { fullName: { contains: '', mode: 'insensitive' } } } }],
    include: {
      student: { include: { user: { select: { fullName: true } } } },
      lesson: { include: { group: { select: { name: true } } } },
    },
    create: z.object({
      studentId: id,
      lessonId: id,
      status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']).optional(),
      note: optionalText,
    }),
    update: z.object({
      studentId: id.optional(),
      lessonId: id.optional(),
      status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']).optional(),
      note: optionalText,
    }),
  },
  payments: {
    model: 'payment',
    search: [{ student: { user: { fullName: { contains: '', mode: 'insensitive' } } } }],
    include: {
      student: { include: { user: { select: { fullName: true } } } },
      enrollment: { include: { group: { include: { course: { select: { name: true } } } } } },
    },
    create: z.object({
      studentId: id,
      enrollmentId: id.optional().nullable(),
      amount: z.coerce.number().positive(),
      method: z.enum(['CASH', 'CARD', 'BANK']),
      status: z.enum(['PAID', 'PENDING', 'CANCELLED']).optional(),
      description: optionalText,
      paidAt: z.coerce.date().optional().nullable(),
    }),
    update: z.object({
      studentId: id.optional(),
      enrollmentId: id.optional().nullable(),
      amount: z.coerce.number().positive().optional(),
      method: z.enum(['CASH', 'CARD', 'BANK']).optional(),
      status: z.enum(['PAID', 'PENDING', 'CANCELLED']).optional(),
      description: optionalText,
      paidAt: z.coerce.date().optional().nullable(),
    }),
  },
  managers: {
    model: 'manager',
    search: [{ user: { fullName: { contains: '', mode: 'insensitive' } } }],
    include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
    create: profileSchema({ department: optionalText, isActive: booleanField.optional() }),
    update: profileUpdateSchema({ department: optionalText, isActive: booleanField.optional() }),
    profile: 'manager',
  },
  grades: {
    model: 'grade',
    search: [{ student: { user: { fullName: { contains: '', mode: 'insensitive' } } } }],
    include: {
      student: { include: { user: { select: { fullName: true } } } },
      lesson: { include: { group: { select: { name: true } } } },
      teacher: { include: { user: { select: { fullName: true } } } },
    },
    create: z.object({ studentId: id, lessonId: id, teacherId: id, value: z.coerce.number().min(0).max(100), comment: optionalText }),
    update: z.object({ studentId: id.optional(), lessonId: id.optional(), teacherId: id.optional(), value: z.coerce.number().min(0).max(100).optional(), comment: optionalText }),
  },
  homework: {
    model: 'homework',
    search: [{ title: { contains: '', mode: 'insensitive' } }],
    include: {
      lesson: { include: { group: { select: { id: true, name: true } } } },
      teacher: { include: { user: { select: { fullName: true } } } },
      submissions: { include: { student: { include: { user: { select: { fullName: true } } } } } },
      _count: { select: { submissions: true } },
    },
    create: z.object({ lessonId: id, teacherId: id, title: z.string().trim().min(2).max(180), description: optionalText, dueAt: z.coerce.date(), status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional() }),
    update: z.object({ lessonId: id.optional(), teacherId: id.optional(), title: z.string().trim().min(2).max(180).optional(), description: optionalText, dueAt: z.coerce.date().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional() }),
  },
  'homework-submissions': {
    model: 'homeworkSubmission',
    search: [{ student: { user: { fullName: { contains: '', mode: 'insensitive' } } } }],
    include: {
      student: { include: { user: { select: { fullName: true } } } },
      homework: { select: { id: true, title: true, dueAt: true } },
    },
    create: z.object({ homeworkId: id, studentId: id, content: optionalText, attachmentUrl: z.string().url().optional().nullable() }),
    update: z.object({ content: optionalText, attachmentUrl: z.string().url().optional().nullable(), status: z.enum(['SUBMITTED', 'REVIEWED', 'REVISION']).optional(), score: z.coerce.number().min(0).max(100).optional().nullable(), feedback: optionalText, reviewedAt: z.coerce.date().optional().nullable() }),
  },
  tests: {
    model: 'test',
    search: [{ title: { contains: '', mode: 'insensitive' } }],
    include: {
      group: { select: { id: true, name: true } },
      teacher: { include: { user: { select: { fullName: true } } } },
      questions: { include: { options: true }, orderBy: { position: 'asc' } },
      _count: { select: { attempts: true } },
    },
    create: z.object({ title: z.string().trim().min(2).max(180), description: optionalText, groupId: id, teacherId: id, startsAt: z.coerce.date().optional().nullable(), endsAt: z.coerce.date().optional().nullable(), durationMin: z.coerce.number().int().positive().max(360).optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional() }),
    update: z.object({ title: z.string().trim().min(2).max(180).optional(), description: optionalText, groupId: id.optional(), teacherId: id.optional(), startsAt: z.coerce.date().optional().nullable(), endsAt: z.coerce.date().optional().nullable(), durationMin: z.coerce.number().int().positive().max(360).optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional() }),
  },
  notifications: {
    model: 'notification',
    search: [{ title: { contains: '', mode: 'insensitive' } }],
    include: { user: { select: { id: true, fullName: true } } },
    create: z.object({ userId: id, title: z.string().trim().min(2).max(180), body: z.string().trim().min(1).max(2000), type: z.enum(['SYSTEM', 'ATTENDANCE', 'HOMEWORK', 'TEST', 'PAYMENT', 'SCHEDULE']).optional(), channel: z.enum(['IN_APP', 'TELEGRAM']).optional() }),
    update: z.object({ title: z.string().trim().min(2).max(180).optional(), body: z.string().trim().min(1).max(2000).optional(), type: z.enum(['SYSTEM', 'ATTENDANCE', 'HOMEWORK', 'TEST', 'PAYMENT', 'SCHEDULE']).optional(), channel: z.enum(['IN_APP', 'TELEGRAM']).optional(), isRead: booleanField.optional(), userId: id.optional() }),
  },
}
resources.attendance = resources.attendances

function createApiRouter(prisma) {
  const router = express.Router()
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  })

  function signToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' })
  }

  function setAuthCookie(res, token) {
    res.cookie('ems_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api',
      maxAge: 8 * 60 * 60 * 1000,
    })
  }

  function setRefreshCookie(res, token) {
    res.cookie('ems_refresh', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    })
  }

  async function issueRefreshToken(res, user) {
    if (!prisma.refreshToken) return
    const token = crypto.randomBytes(48).toString('hex')
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
    await prisma.refreshToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    })
    setRefreshCookie(res, token)
  }

  async function sendTelegram(chatId, text) {
    if (!process.env.TELEGRAM_BOT_TOKEN || !chatId) return false
    try {
      const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
      })
      return response.ok
    } catch (error) {
      console.error('Telegram notification failed:', error.message)
      return false
    }
  }

  async function requireAuth(req, res, next) {
    const token = req.cookies.ems_token || req.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (!token) return res.status(401).json({ error: 'Tizimga kirish talab qilinadi.' })

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET)
      const user = await prisma.user.findUnique({
        where: { id: Number(payload.sub) },
        select: { id: true, fullName: true, email: true, role: true },
      })
      if (!user || !['ADMIN', 'TEACHER', 'STUDENT', 'PARENT', 'MANAGER'].includes(user.role)) {
        return res.status(401).json({ error: 'Sessiya yaroqsiz yoki ruxsat yo‘q.' })
      }
      req.user = user
      next()
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
        return res.status(401).json({ error: 'Sessiya tugagan. Qayta tizimga kiring.' })
      }
      next(error)
    }
  }

  function requireManagement(req, res, next) {
    if (!['ADMIN', 'MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Bu amal uchun ruxsat yo‘q.' })
    }
    next()
  }

  function requireResourceWrite(path) {
    return (req, res, next) => {
      const allowed = ['ADMIN', 'MANAGER'].includes(req.user.role)
        || (req.user.role === 'TEACHER' && ['grades', 'homework', 'homework-submissions', 'tests', 'attendance', 'attendances'].includes(path))
        || (req.user.role === 'STUDENT' && path === 'homework-submissions')
      if (!allowed) return res.status(403).json({ error: 'Bu amal uchun ruxsat yo‘q.' })
      next()
    }
  }

  function requireResourceRead(path) {
    const readByRole = {
      ADMIN: null,
      MANAGER: new Set(['students', 'parents', 'managers', 'courses', 'groups', 'enrollments', 'lessons', 'attendances', 'attendance', 'grades', 'homework', 'homework-submissions', 'tests', 'payments', 'notifications']),
      TEACHER: new Set(['courses', 'students', 'groups', 'lessons', 'attendances', 'attendance', 'grades', 'homework', 'homework-submissions', 'tests', 'notifications']),
      STUDENT: new Set(['courses', 'groups', 'lessons', 'attendances', 'attendance', 'grades', 'homework', 'homework-submissions', 'tests', 'payments', 'notifications']),
      PARENT: new Set(['groups', 'lessons', 'attendances', 'attendance', 'grades', 'tests', 'payments', 'notifications']),
    }
    return (req, res, next) => {
      if (req.user.role === 'ADMIN') return next()
      if (readByRole[req.user.role]?.has(path) || path === 'notifications') return next()
      return res.status(403).json({ error: 'Bu sahifa yoki maʼlumot sizga berilmagan.' })
    }
  }

  router.get('/auth/status', async (_req, res, next) => {
    try {
      res.json({ setupRequired: (await prisma.user.count()) === 0 })
    } catch (error) {
      next(error)
    }
  })

  router.post('/auth/setup', authLimiter, async (req, res, next) => {
    try {
      const body = z.object({
        fullName: userFields.fullName,
        email: userFields.email,
        password: userFields.password,
      }).parse(req.body)
      const user = await prisma.$transaction(async (tx) => {
        if (await tx.user.count() !== 0) {
          const error = new Error('Birinchi administrator oldin yaratilgan.')
          error.status = 409
          throw error
        }
        return tx.user.create({
          data: {
            fullName: body.fullName,
            email: body.email.toLowerCase(),
            passwordHash: await bcrypt.hash(body.password, 12),
            role: 'ADMIN',
          },
          select: { id: true, fullName: true, email: true, role: true },
        })
      })
      setAuthCookie(res, signToken(user))
      await issueRefreshToken(res, user)
      res.status(201).json({ user })
    } catch (error) {
      next(error)
    }
  })

  router.post('/auth/login', authLimiter, async (req, res, next) => {
    try {
      const body = z.object({
        email: z.string().trim().email(),
        password: z.string().min(1).max(100),
      }).parse(req.body)
      const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } })
      if (!user || !['ADMIN', 'TEACHER', 'STUDENT', 'PARENT', 'MANAGER'].includes(user.role) || !(await bcrypt.compare(body.password, user.passwordHash))) {
        return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri.' })
      }
      const safeUser = { id: user.id, fullName: user.fullName, email: user.email, role: user.role }
      setAuthCookie(res, signToken(safeUser))
      await issueRefreshToken(res, safeUser)
      res.json({ user: safeUser })
    } catch (error) {
      next(error)
    }
  })

  router.post('/auth/logout', async (req, res, next) => {
    try {
      const refreshToken = req.cookies.ems_refresh
      if (refreshToken) {
        const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
        await prisma.refreshToken.updateMany({
          where: { tokenHash, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      }
    } catch (error) {
      return next(error)
    }
    res.clearCookie('ems_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api' })
    res.clearCookie('ems_refresh', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' })
    res.clearCookie('ems_refresh', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth' })
    res.status(204).end()
  })

  router.post('/auth/refresh', async (req, res, next) => {
    try {
      const refreshToken = req.cookies.ems_refresh
      if (!refreshToken) return res.status(401).json({ error: 'Refresh sessiya topilmadi.' })
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
      const stored = await prisma.refreshToken.findFirst({
        where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
        include: { user: { select: { id: true, fullName: true, email: true, role: true } } },
      })
      if (!stored) return res.status(401).json({ error: 'Refresh sessiya yaroqsiz.' })
      await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } })
      setAuthCookie(res, signToken(stored.user))
      await issueRefreshToken(res, stored.user)
      res.json({ user: stored.user })
    } catch (error) {
      next(error)
    }
  })

  router.post('/auth/register', authLimiter, async (req, res, next) => {
    try {
      const body = z.object({
        fullName: userFields.fullName,
        email: userFields.email,
        password: userFields.password,
        role: z.enum(['STUDENT', 'PARENT']),
        phone: z.string().trim().max(40).optional(),
      }).parse(req.body)
      const user = await prisma.$transaction(async (tx) => {
        if (body.role === 'STUDENT') {
          return tx.user.create({
            data: {
              fullName: body.fullName,
              email: body.email.toLowerCase(),
              phone: body.phone,
              passwordHash: await bcrypt.hash(body.password, 12),
              role: 'STUDENT',
              student: { create: {} },
            },
            select: { id: true, fullName: true, email: true, role: true },
          })
        }
        return tx.user.create({
          data: {
            fullName: body.fullName,
            email: body.email.toLowerCase(),
            phone: body.phone,
            passwordHash: await bcrypt.hash(body.password, 12),
            role: 'PARENT',
            parent: { create: {} },
          },
          select: { id: true, fullName: true, email: true, role: true },
        })
      })
      setAuthCookie(res, signToken(user))
      await issueRefreshToken(res, user)
      res.status(201).json({ user })
    } catch (error) {
      next(error)
    }
  })

  router.get('/auth/me', requireAuth, (req, res) => res.json({ user: req.user }))
  router.patch('/auth/me', requireAuth, async (req, res, next) => {
    try {
      const body = z.object({
        fullName: userFields.fullName.optional(),
        email: userFields.email.optional(),
        currentPassword: z.string().min(1).max(100).optional(),
        password: z.string().min(8).max(100).optional(),
      }).refine((value) => !value.password || value.currentPassword, {
        message: 'Parolni yangilash uchun amaldagi parolni kiriting.',
        path: ['currentPassword'],
      }).parse(req.body)
      const update = {
        ...(body.fullName ? { fullName: body.fullName } : {}),
        ...(body.email ? { email: body.email.toLowerCase() } : {}),
      }
      if (body.password) {
        const current = await prisma.user.findUnique({ where: { id: req.user.id } })
        if (!current || !(await bcrypt.compare(body.currentPassword, current.passwordHash))) {
          return res.status(400).json({ error: 'Amaldagi parol noto‘g‘ri.' })
        }
        update.passwordHash = await bcrypt.hash(body.password, 12)
      }
      const user = await prisma.user.update({
        where: { id: req.user.id },
        data: update,
        select: { id: true, fullName: true, email: true, role: true },
      })
      res.json({ user })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/auth/telegram', requireAuth, async (req, res, next) => {
    try {
      const body = z.object({ telegramChatId: z.string().trim().regex(/^-?\d{6,20}$/).nullable() }).parse(req.body)
      const user = await prisma.user.update({
        where: { id: req.user.id },
        data: { telegramChatId: body.telegramChatId },
        select: { id: true, fullName: true, email: true, role: true, telegramChatId: true },
      })
      res.json({ user })
    } catch (error) {
      next(error)
    }
  })

  router.get('/dashboard', requireAuth, async (req, res, next) => {
    try {
      const now = new Date()
      if (req.user.role === 'TEACHER') {
        const teacher = await prisma.teacher.findUnique({
          where: { userId: req.user.id },
          include: {
            groups: { include: { _count: { select: { enrollments: true } }, lessons: { where: { startsAt: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) } }, orderBy: { startsAt: 'asc' } } } },
          },
        })
        if (!teacher) return res.status(404).json({ error: 'Ustoz profili topilmadi.' })
        const studentIds = await prisma.enrollment.findMany({
          where: { group: { teacherId: teacher.id }, status: 'ACTIVE' },
          select: { studentId: true },
          distinct: ['studentId'],
        })
        const [attendanceCount, homeworkCount, testCount] = await Promise.all([
          prisma.attendance.count({ where: { lesson: { group: { teacherId: teacher.id } } } }),
          prisma.homework.count({ where: { teacherId: teacher.id } }),
          prisma.test.count({ where: { teacherId: teacher.id } }),
        ])
        return res.json({
          role: 'TEACHER',
          stats: {
            groups: teacher.groups.length,
            students: studentIds.length,
            todayLessons: teacher.groups.reduce((total, group) => total + group.lessons.length, 0),
            attendanceRecords: attendanceCount,
            homework: homeworkCount,
            tests: testCount,
          },
          groups: teacher.groups,
        })
      }
      if (req.user.role === 'STUDENT') {
        const student = await prisma.student.findUnique({
          where: { userId: req.user.id },
          include: {
            enrollments: { include: { group: { include: { course: true, teacher: { include: { user: { select: { fullName: true } } } }, lessons: { orderBy: { startsAt: 'asc' } } } } } },
            grades: { orderBy: { gradedAt: 'desc' } },
            attendances: true,
            payments: { orderBy: { createdAt: 'desc' } },
          },
        })
        if (!student) return res.status(404).json({ error: 'O‘quvchi profili topilmadi.' })
        const avg = student.grades.length ? student.grades.reduce((total, grade) => total + Number(grade.value), 0) / student.grades.length : 0
        const present = student.attendances.filter((entry) => entry.status === 'PRESENT').length
        const attendanceRate = student.attendances.length ? Math.round((present / student.attendances.length) * 100) : 0
        const debt = student.payments.filter((payment) => payment.status === 'PENDING').reduce((total, payment) => total + Number(payment.amount), 0)
        return res.json({
          role: 'STUDENT',
          stats: {
            courses: new Set(student.enrollments.map((entry) => entry.group.courseId)).size,
            attendanceRate,
            averageGrade: Number(avg.toFixed(2)),
            pendingPayments: debt,
            pendingHomework: await prisma.homework.count({
              where: {
                status: 'PUBLISHED',
                lesson: { group: { enrollments: { some: { studentId: student.id, status: 'ACTIVE' } } } },
                submissions: { none: { studentId: student.id } },
              },
            }),
          },
          enrollments: student.enrollments,
          grades: student.grades,
          payments: student.payments,
        })
      }
      if (req.user.role === 'PARENT') {
        const parent = await prisma.parent.findUnique({
          where: { userId: req.user.id },
          include: {
            studentLinks: { include: { student: { include: { user: { select: { fullName: true, email: true } }, grades: true, attendances: true, payments: true } } } },
          },
        })
        if (!parent) return res.status(404).json({ error: 'Ota-ona profili topilmadi.' })
        const children = parent.studentLinks.map((link) => link.student)
        const debt = children.reduce((total, child) => total + child.payments.filter((payment) => payment.status === 'PENDING').reduce((sum, payment) => sum + Number(payment.amount), 0), 0)
        return res.json({
          role: 'PARENT',
          stats: { children: children.length, debt, attendanceRecords: children.reduce((total, child) => total + child.attendances.length, 0), grades: children.reduce((total, child) => total + child.grades.length, 0) },
          children,
        })
      }
      if (req.user.role === 'MANAGER') {
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        const [newStudents, activeGroups, todayPayments, debt] = await Promise.all([
          prisma.student.count({ where: { createdAt: { gte: todayStart, lt: tomorrow } } }),
          prisma.group.count({ where: { status: 'ACTIVE' } }),
          prisma.payment.aggregate({ where: { status: 'PAID', paidAt: { gte: todayStart, lt: tomorrow } }, _sum: { amount: true } }),
          prisma.payment.aggregate({ where: { status: 'PENDING' }, _sum: { amount: true } }),
        ])
        return res.json({
          role: 'MANAGER',
          stats: {
            newStudents,
            activeGroups,
            todayPayments: Number(todayPayments._sum.amount || 0),
            debt: Number(debt._sum.amount || 0),
          },
        })
      }
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      const months = Array.from({ length: 6 }, (_unused, index) => {
        const start = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
        const end = new Date(now.getFullYear(), now.getMonth() - 4 + index, 1)
        return { start, end }
      })
      const [students, teachers, courses, groups, paid, pending, today, todayCount, recentPayments, monthly] = await Promise.all([
        prisma.student.count(),
        prisma.teacher.count(),
        prisma.course.count(),
        prisma.group.count(),
        prisma.payment.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } }),
        prisma.payment.aggregate({ where: { status: 'PENDING' }, _sum: { amount: true } }),
        prisma.payment.aggregate({ where: { status: 'PAID', paidAt: { gte: todayStart, lt: tomorrow } }, _sum: { amount: true } }),
        prisma.payment.count({ where: { status: 'PAID', paidAt: { gte: todayStart, lt: tomorrow } } }),
        prisma.payment.findMany({
          take: 8,
          orderBy: { createdAt: 'desc' },
          include: { student: { include: { user: { select: { fullName: true } } } } },
        }),
        Promise.all(months.map(async ({ start, end }) => {
          const [revenue, studentCount] = await Promise.all([
            prisma.payment.aggregate({
              where: { status: 'PAID', paidAt: { gte: start, lt: end } },
              _sum: { amount: true },
            }),
            prisma.student.count({ where: { createdAt: { gte: start, lt: end } } }),
          ])
          return {
            month: start.toLocaleString('uz-UZ', { month: 'short' }),
            revenue: Number(revenue._sum.amount || 0),
            students: studentCount,
          }
        })),
      ])
      res.json({
        stats: {
          students,
          teachers,
          courses,
          groups,
          revenue: Number(paid._sum.amount || 0),
          debt: Number(pending._sum.amount || 0),
          todayRevenue: Number(today._sum.amount || 0),
          todayPayments: todayCount,
        },
        recentPayments,
        monthly,
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/analytics', requireAuth, async (_req, res, next) => {
    try {
      const months = Array.from({ length: 12 }, (_unused, index) => {
        const start = new Date(new Date().getFullYear(), new Date().getMonth() - 11 + index, 1)
        const end = new Date(new Date().getFullYear(), new Date().getMonth() - 10 + index, 1)
        return { start, end }
      })
      const [students, teachers, groups, pending, monthly, groupStatuses, debts] = await Promise.all([
        prisma.student.count(),
        prisma.teacher.groupBy({ by: ['isActive'], _count: { _all: true } }),
        prisma.group.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.payment.aggregate({ where: { status: 'PENDING' }, _sum: { amount: true } }),
        Promise.all(months.map(async ({ start, end }) => {
          const [revenue, studentCount] = await Promise.all([
            prisma.payment.aggregate({ where: { status: 'PAID', paidAt: { gte: start, lt: end } }, _sum: { amount: true } }),
            prisma.student.count({ where: { createdAt: { gte: start, lt: end } } }),
          ])
          return {
            month: start.toLocaleString('uz-UZ', { month: 'short' }),
            revenue: Number(revenue._sum.amount || 0),
            students: studentCount,
          }
        })),
        prisma.payment.groupBy({
          by: ['studentId'],
          where: { status: 'PENDING' },
          _sum: { amount: true },
          orderBy: { _sum: { amount: 'desc' } },
          take: 8,
        }),
      ])
      const indebtedStudents = debts.length
        ? await prisma.student.findMany({
            where: { id: { in: debts.map((debt) => debt.studentId) } },
            include: { user: { select: { fullName: true } } },
          })
        : []
      const names = new Map(indebtedStudents.map((student) => [student.id, student.user.fullName]))
      res.json({
        students,
        teachers: {
          active: teachers.find((entry) => entry.isActive)?._count._all || 0,
          inactive: teachers.find((entry) => !entry.isActive)?._count._all || 0,
        },
        groups: groupStatuses.map((entry) => ({ status: entry.status, count: entry._count._all })),
        debt: Number(pending._sum.amount || 0),
        indebtedStudents: debts.map((entry) => ({
          studentId: entry.studentId,
          fullName: names.get(entry.studentId) || 'Nomaʼlum',
          amount: Number(entry._sum.amount || 0),
        })),
        monthly,
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/tests/:id/start', requireAuth, async (req, res, next) => {
    try {
      if (req.user.role !== 'STUDENT') return res.status(403).json({ error: 'Faqat o‘quvchi testni boshlashi mumkin.' })
      const testId = id.parse(req.params.id)
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } })
      if (!student) return res.status(404).json({ error: 'O‘quvchi profili topilmadi.' })
      const test = await prisma.test.findUnique({
        where: { id: testId },
        include: {
          group: { include: { enrollments: { where: { studentId: student.id, status: 'ACTIVE' } } } },
          questions: { include: { options: { select: { id: true, text: true } } }, orderBy: { position: 'asc' } },
        },
      })
      if (!test || test.status !== 'PUBLISHED') return res.status(404).json({ error: 'Test faol emas.' })
      if (!test.group.enrollments.length) return res.status(403).json({ error: 'Siz bu test guruhiga birikmagansiz.' })
      const existing = await prisma.testAttempt.findUnique({ where: { testId_studentId: { testId, studentId: student.id } } })
      if (existing?.finishedAt) return res.status(409).json({ error: 'Testga avval javob berilgan.' })
      const attempt = existing || await prisma.testAttempt.create({ data: { testId, studentId: student.id } })
      res.json({ attempt, test: { id: test.id, title: test.title, durationMin: test.durationMin, questions: test.questions } })
    } catch (error) {
      next(error)
    }
  })

  router.post('/tests/:id/submit', requireAuth, async (req, res, next) => {
    try {
      if (req.user.role !== 'STUDENT') return res.status(403).json({ error: 'Faqat o‘quvchi testni yakunlashi mumkin.' })
      const body = z.object({
        answers: z.array(z.object({ questionId: id, optionId: id })).max(500),
      }).parse(req.body)
      const testId = id.parse(req.params.id)
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } })
      if (!student) return res.status(404).json({ error: 'O‘quvchi profili topilmadi.' })
      const attempt = await prisma.testAttempt.findUnique({ where: { testId_studentId: { testId, studentId: student.id } } })
      if (!attempt) return res.status(404).json({ error: 'Avval testni boshlang.' })
      if (attempt.finishedAt) return res.status(409).json({ error: 'Test allaqachon yakunlangan.' })
      const test = await prisma.test.findUnique({
        where: { id: testId },
        include: { questions: { include: { options: true } } },
      })
      if (!test) return res.status(404).json({ error: 'Test topilmadi.' })
      const elapsed = (Date.now() - attempt.startedAt.getTime()) / 60000
      if (test.endsAt && test.endsAt.getTime() < Date.now()) {
        return res.status(409).json({ error: 'Test uchun belgilangan vaqt tugagan.' })
      }
      if (elapsed > test.durationMin) return res.status(409).json({ error: 'Test davomiyligi tugagan.' })

      let score = 0
      let maxScore = 0
      for (const question of test.questions) {
        maxScore += Number(question.points)
        const answer = body.answers.find((entry) => entry.questionId === question.id)
        const option = question.options.find((entry) => entry.id === answer?.optionId)
        if (option?.isCorrect) score += Number(question.points)
      }
      await prisma.$transaction(async (tx) => {
        await tx.answer.deleteMany({ where: { attemptId: attempt.id } })
        await tx.answer.createMany({
          data: body.answers.map((answer) => ({
            attemptId: attempt.id,
            questionId: answer.questionId,
            selectedOptionId: answer.optionId,
          })),
        })
        await tx.testAttempt.update({
          where: { id: attempt.id },
          data: { finishedAt: new Date(), score },
        })
      })
      res.json({ score, maxScore, percentage: maxScore ? Math.round((score / maxScore) * 100) : 0 })
    } catch (error) {
      next(error)
    }
  })

  async function getReportRows(type) {
    if (type === 'students') {
      const rows = await prisma.student.findMany({ include: { user: { select: { fullName: true, email: true, phone: true } } }, orderBy: { id: 'asc' } })
      return { title: 'O‘quvchilar hisoboti', columns: ['ID', 'Ism', 'Email', 'Telefon'], rows: rows.map((row) => [row.id, row.user.fullName, row.user.email, row.user.phone || '']) }
    }
    if (type === 'teachers') {
      const rows = await prisma.teacher.findMany({ include: { user: { select: { fullName: true, email: true, phone: true } } }, orderBy: { id: 'asc' } })
      return { title: 'Ustozlar hisoboti', columns: ['ID', 'Ism', 'Email', 'Telefon', 'Faol'], rows: rows.map((row) => [row.id, row.user.fullName, row.user.email, row.user.phone || '', row.isActive ? 'Ha' : 'Yo‘q']) }
    }
    if (type === 'payments') {
      const rows = await prisma.payment.findMany({ include: { student: { include: { user: { select: { fullName: true } } } } }, orderBy: { createdAt: 'desc' } })
      return { title: 'To‘lovlar hisoboti', columns: ['ID', 'O‘quvchi', 'Summa', 'Usul', 'Holat', 'Sana'], rows: rows.map((row) => [row.id, row.student.user.fullName, Number(row.amount), row.method, row.status, row.paidAt || row.createdAt]) }
    }
    if (type === 'attendance') {
      const rows = await prisma.attendance.findMany({ include: { student: { include: { user: { select: { fullName: true } } } }, lesson: { include: { group: { select: { name: true } } } } }, orderBy: { id: 'desc' } })
      return { title: 'Davomat hisoboti', columns: ['O‘quvchi', 'Guruh', 'Holat', 'Izoh'], rows: rows.map((row) => [row.student.user.fullName, row.lesson.group.name, row.status, row.note || '']) }
    }
    if (type === 'tests') {
      const rows = await prisma.testAttempt.findMany({ include: { student: { include: { user: { select: { fullName: true } } } }, test: { select: { title: true } } }, orderBy: { startedAt: 'desc' } })
      return { title: 'Test natijalari hisoboti', columns: ['O‘quvchi', 'Test', 'Ball', 'Yakunlangan'], rows: rows.map((row) => [row.student.user.fullName, row.test.title, row.score === null ? '' : Number(row.score), row.finishedAt || '']) }
    }
    const rows = await prisma.payment.findMany({ where: { status: 'PENDING' }, include: { student: { include: { user: { select: { fullName: true } } } } } })
    return { title: 'Qarzdorlar hisoboti', columns: ['O‘quvchi', 'Qarzdorlik'], rows: rows.map((row) => [row.student.user.fullName, Number(row.amount)]) }
  }

  router.get('/reports/:type/export/:format', requireAuth, async (req, res, next) => {
    try {
      if (!['ADMIN', 'MANAGER'].includes(req.user.role)) return res.status(403).json({ error: 'Hisobotga faqat admin yoki menejer kirishi mumkin.' })
      const type = z.enum(['students', 'teachers', 'payments', 'debtors', 'attendance', 'tests']).parse(req.params.type)
      const format = z.enum(['pdf', 'xlsx']).parse(req.params.format)
      const report = await getReportRows(type)
      const safeName = `${type}-${new Date().toISOString().slice(0, 10)}`
      if (format === 'xlsx') {
        const workbook = new ExcelJS.Workbook()
        const sheet = workbook.addWorksheet(report.title)
        sheet.addRow(report.columns)
        report.rows.forEach((row) => sheet.addRow(row))
        sheet.getRow(1).font = { bold: true }
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}.xlsx"`)
        await workbook.xlsx.write(res)
        return res.end()
      }
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`)
      const document = new PDFDocument({ margin: 36, size: 'A4' })
      document.pipe(res)
      document.fontSize(16).text(report.title)
      document.moveDown()
      document.fontSize(9)
      report.rows.forEach((row, index) => {
        document.text(`${index + 1}. ${row.join(' | ')}`)
      })
      document.end()
    } catch (error) {
      next(error)
    }
  })

  router.post('/attendance/bulk', requireAuth, async (req, res, next) => {
    try {
      if (!['ADMIN', 'TEACHER', 'MANAGER'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Davomatni faqat admin, menejer yoki ustoz belgilashi mumkin.' })
      }
      const body = z.object({
        lessonId: id,
        records: z.array(z.object({
          studentId: id,
          status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
          note: z.string().trim().max(2000).optional().nullable(),
        })).min(1).max(500),
      }).parse(req.body)
      const lesson = await prisma.lesson.findUnique({
        where: { id: body.lessonId },
        include: { group: { include: { teacher: true } } },
      })
      if (!lesson) return res.status(404).json({ error: 'Dars topilmadi.' })
      if (req.user.role === 'TEACHER') {
        const teacher = await prisma.teacher.findUnique({ where: { userId: req.user.id } })
        if (!teacher || lesson.group.teacherId !== teacher.id) {
          return res.status(403).json({ error: 'Bu dars sizning guruhingizga tegishli emas.' })
        }
      }
      const operations = body.records.map((record) =>
        prisma.attendance.upsert({
          where: { studentId_lessonId: { studentId: record.studentId, lessonId: body.lessonId } },
          update: { status: record.status, note: record.note || null },
          create: { studentId: record.studentId, lessonId: body.lessonId, status: record.status, note: record.note || null },
        }),
      )
      const items = await prisma.$transaction(operations)
      res.status(200).json({ items, count: items.length })
    } catch (error) {
      next(error)
    }
  })

  for (const [path, config] of Object.entries(resources)) {
    const model = prisma[config.model]

    router.get(`/${path}`, requireAuth, requireResourceRead(path), async (req, res, next) => {
      try {
        const query = pageSchema.parse(req.query)
        const searchOr = query.search
          ? config.search.map((condition) => {
              const setSearch = (value) => {
                for (const [key, nested] of Object.entries(value)) {
                  if (nested && typeof nested === 'object' && 'contains' in nested) {
                    nested.contains = query.search
                  } else {
                    setSearch(nested)
                  }
                }
              }
              const copy = structuredClone(condition)
              setSearch(copy)
              return copy
            })
          : undefined
        const where = {
          ...(searchOr ? { OR: searchOr } : {}),
          ...(query.status && ['groups', 'enrollments', 'attendance', 'attendances', 'payments'].includes(path) ? { status: query.status } : {}),
          ...(query.status && path === 'teachers' ? { isActive: query.status === 'ACTIVE' } : {}),
          ...(query.status && path === 'students' && query.status === 'ACTIVE' ? { enrollments: { some: { status: 'ACTIVE' } } } : {}),
          ...(query.status && path === 'students' && query.status === 'INACTIVE' ? { enrollments: { none: { status: 'ACTIVE' } } } : {}),
          ...(req.user.role === 'STUDENT' && path === 'students' ? { userId: req.user.id } : {}),
          ...(req.user.role === 'STUDENT' && path === 'groups' ? { enrollments: { some: { student: { userId: req.user.id }, status: 'ACTIVE' } } } : {}),
          ...(req.user.role === 'TEACHER' && path === 'groups' ? { teacher: { userId: req.user.id } } : {}),
          ...(req.user.role === 'STUDENT' && path === 'payments' ? { student: { userId: req.user.id } } : {}),
          ...(req.user.role === 'STUDENT' && path === 'grades' ? { student: { userId: req.user.id } } : {}),
          ...(req.user.role === 'TEACHER' && path === 'grades' ? { teacher: { userId: req.user.id } } : {}),
          ...(req.user.role === 'TEACHER' && path === 'homework' ? { teacher: { userId: req.user.id } } : {}),
          ...(req.user.role === 'TEACHER' && path === 'tests' ? { teacher: { userId: req.user.id } } : {}),
          ...(req.user.role === 'STUDENT' && path === 'attendances' ? { student: { userId: req.user.id } } : {}),
          ...(req.user.role === 'STUDENT' && path === 'attendance' ? { student: { userId: req.user.id } } : {}),
        }
        const [items, total] = await Promise.all([
          model.findMany({
            where,
            include: config.include,
            orderBy: { [path === 'grades' ? 'gradedAt' : path === 'lessons' ? 'startsAt' : path === 'attendances' || path === 'attendance' ? 'id' : path === 'homework-submissions' ? 'submittedAt' : 'createdAt']: 'desc' },
            skip: (query.page - 1) * query.limit,
            take: query.limit,
          }),
          model.count({ where }),
        ])
        let safeItems = items
        if (path === 'notifications' && !['ADMIN', 'MANAGER'].includes(req.user.role)) {
          safeItems = items.filter((item) => item.userId === req.user.id)
        }
        if (path === 'tests' && ['STUDENT', 'PARENT'].includes(req.user.role)) {
          safeItems = items.map((item) => ({
            ...item,
            questions: item.questions?.map((question) => ({
              ...question,
              options: question.options?.map(({ isCorrect, ...option }) => option),
            })),
          }))
        }
        res.json({ items: safeItems, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } })
      } catch (error) {
        next(error)
      }
    })

    router.get(`/${path}/:id`, requireAuth, requireResourceRead(path), async (req, res, next) => {
      try {
        const item = await model.findUnique({ where: { id: id.parse(req.params.id) }, include: config.include })
        if (!item) return res.status(404).json({ error: 'Ma’lumot topilmadi.' })
        let safeItem = item
        if (path === 'notifications' && !['ADMIN', 'MANAGER'].includes(req.user.role) && item.userId !== req.user.id) {
          return res.status(403).json({ error: 'Bu bildirishnoma sizga tegishli emas.' })
        }
        if (path === 'tests' && ['STUDENT', 'PARENT'].includes(req.user.role)) {
          safeItem = {
            ...item,
            questions: item.questions?.map((question) => ({
              ...question,
              options: question.options?.map(({ isCorrect, ...option }) => option),
            })),
          }
        }
        res.json({ item: safeItem })
      } catch (error) {
        next(error)
      }
    })

    router.post(`/${path}`, requireAuth, requireResourceWrite(path), async (req, res, next) => {
      try {
        const body = config.create.parse(req.body)
        if (path === 'enrollments') {
          const group = await prisma.group.findUnique({
            where: { id: body.groupId },
            include: { _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } },
          })
          if (!group) return res.status(404).json({ error: 'Tanlangan guruh topilmadi.' })
          if (group._count.enrollments >= group.capacity) {
            return res.status(409).json({ error: 'Guruh sig‘imi to‘lgan.' })
          }
        }
        if (path === 'payments' && body.enrollmentId) {
          const enrollment = await prisma.enrollment.findUnique({ where: { id: body.enrollmentId } })
          if (!enrollment || enrollment.studentId !== body.studentId) {
            return res.status(400).json({ error: 'Yozilish tanlangan o‘quvchiga tegishli emas.' })
          }
        }
        let data
        if (config.profile) {
          const { fullName, email, password, phone, parentIds, studentIds, ...profile } = body
          const relation = config.profile === 'student'
            ? { ...(parentIds ? { parentLinks: { create: parentIds.map((parentId) => ({ parent: { connect: { id: parentId } } })) } } : {}) }
            : config.profile === 'parent'
              ? { ...(studentIds ? { studentLinks: { create: studentIds.map((studentId) => ({ student: { connect: { id: studentId } } })) } } : {}) }
              : {}
          data = {
            ...profile,
            user: {
              create: {
                fullName,
                email: email.toLowerCase(),
                phone,
                passwordHash: await bcrypt.hash(password, 12),
                role: config.profile.toUpperCase(),
              },
            },
            ...relation,
          }
        } else {
          data = {
            ...body,
            ...(path === 'payments' && body.status === 'PAID' && !body.paidAt ? { paidAt: new Date() } : {}),
          }
        }
        const item = await model.create({ data, include: config.include })
        if (path === 'notifications' && item.channel === 'TELEGRAM') {
          const recipient = await prisma.user.findUnique({ where: { id: item.userId }, select: { telegramChatId: true } })
          if (recipient?.telegramChatId) await sendTelegram(recipient.telegramChatId, `${item.title}\n${item.body}`)
        }
        res.status(201).json({ item })
      } catch (error) {
        next(error)
      }
    })

    router.put(`/${path}/:id`, requireAuth, requireResourceWrite(path), async (req, res, next) => {
      try {
        const body = config.update.parse(req.body)
        const recordId = id.parse(req.params.id)
        if (path === 'payments' && body.enrollmentId) {
          const current = await prisma.payment.findUnique({ where: { id: recordId } })
          const studentId = body.studentId ?? current?.studentId
          const enrollment = await prisma.enrollment.findUnique({ where: { id: body.enrollmentId } })
          if (!enrollment || enrollment.studentId !== studentId) {
            return res.status(400).json({ error: 'Yozilish tanlangan o‘quvchiga tegishli emas.' })
          }
        }
        let data
        if (config.profile) {
          const { fullName, email, password, phone, parentIds, studentIds, ...profile } = body
          const user = {
            ...(fullName !== undefined ? { fullName } : {}),
            ...(email !== undefined ? { email: email.toLowerCase() } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}),
          }
          const relation = config.profile === 'student' && parentIds
            ? { parentLinks: { deleteMany: {}, create: parentIds.map((parentId) => ({ parent: { connect: { id: parentId } } })) } }
            : config.profile === 'parent' && studentIds
              ? { studentLinks: { deleteMany: {}, create: studentIds.map((studentId) => ({ student: { connect: { id: studentId } } })) } }
              : {}
          data = {
            ...profile,
            ...(Object.keys(user).length ? { user: { update: user } } : {}),
            ...relation,
          }
        } else {
          data = {
            ...body,
            ...(path === 'payments' && body.status === 'PAID' && !body.paidAt ? { paidAt: new Date() } : {}),
          }
        }
        const item = await model.update({ where: { id: recordId }, data, include: config.include })
        res.json({ item })
      } catch (error) {
        next(error)
      }
    })

    router.patch(`/${path}/:id`, requireAuth, requireResourceWrite(path), async (req, res, next) => {
      try {
        const body = config.update.parse(req.body)
        const recordId = id.parse(req.params.id)
        if (path === 'payments' && body.enrollmentId) {
          const current = await prisma.payment.findUnique({ where: { id: recordId } })
          const studentId = body.studentId ?? current?.studentId
          const enrollment = await prisma.enrollment.findUnique({ where: { id: body.enrollmentId } })
          if (!enrollment || enrollment.studentId !== studentId) {
            return res.status(400).json({ error: 'Yozilish tanlangan o‘quvchiga tegishli emas.' })
          }
        }
        let data
        if (config.profile) {
          const { fullName, email, password, phone, parentIds, studentIds, ...profile } = body
          const user = {
            ...(fullName !== undefined ? { fullName } : {}),
            ...(email !== undefined ? { email: email.toLowerCase() } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}),
          }
          const relation = config.profile === 'student' && parentIds
            ? { parentLinks: { deleteMany: {}, create: parentIds.map((parentId) => ({ parent: { connect: { id: parentId } } })) } }
            : config.profile === 'parent' && studentIds
              ? { studentLinks: { deleteMany: {}, create: studentIds.map((studentId) => ({ student: { connect: { id: studentId } } })) } }
              : {}
          data = {
            ...profile,
            ...(Object.keys(user).length ? { user: { update: user } } : {}),
            ...relation,
          }
        } else {
          data = {
            ...body,
            ...(path === 'payments' && body.status === 'PAID' && !body.paidAt ? { paidAt: new Date() } : {}),
          }
        }
        const item = await model.update({ where: { id: recordId }, data, include: config.include })
        res.json({ item })
      } catch (error) {
        next(error)
      }
    })

    router.delete(`/${path}/:id`, requireAuth, requireResourceWrite(path), async (req, res, next) => {
      try {
        await model.delete({ where: { id: id.parse(req.params.id) } })
        res.status(204).end()
      } catch (error) {
        next(error)
      }
    })
  }

  router.use((error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Kiritilgan ma’lumotlarni tekshiring.',
        details: error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
      })
    }
    if (error.code === 'P2002') return res.status(409).json({ error: 'Bu email yoki bog‘lanish allaqachon mavjud.' })
    if (error.code === 'P2003' || error.code === 'P2014') return res.status(409).json({ error: 'Bog‘langan ma’lumotlar sababli amal bajarilmadi.' })
    if (error.code === 'P2025') return res.status(404).json({ error: 'Ma’lumot topilmadi.' })
    if (error.status) return res.status(error.status).json({ error: error.message })
    console.error(error)
    res.status(500).json({ error: 'Serverda kutilmagan xatolik yuz berdi.' })
  })

  return router
}

module.exports = { createApiRouter }
