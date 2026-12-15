process.env.JWT_SECRET = 'jest-secret-with-at-least-thirty-two-characters'

const express = require('express')
const cookieParser = require('cookie-parser')
const request = require('supertest')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { createApiRouter } = require('../src/api')

function createMockPrisma() {
  return {
    user: {
      count: jest.fn().mockResolvedValue(5),
      findUnique: jest.fn().mockResolvedValue({
        id: 1,
        fullName: 'Test Admin',
        email: 'admin@education.uz',
        role: 'ADMIN',
        passwordHash: bcrypt.hashSync('Admin123!', 4),
      }),
      update: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    teacher: {
      findUnique: jest.fn(),
    },
    lesson: {
      findUnique: jest.fn(),
    },
    attendance: {
      upsert: jest.fn().mockImplementation(({ create }) => Promise.resolve({ id: 1, ...create })),
    },
    $transaction: jest.fn().mockImplementation((operations) =>
      Array.isArray(operations) ? Promise.all(operations) : operations({
        attendance: { upsert: jest.fn() },
      }),
    ),
  }
}

function createApp(prisma) {
  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/v1', createApiRouter(prisma))
  app.use((error, _req, res, _next) => {
    res.status(error.status || 500).json({ error: error.message || 'Server error' })
  })
  return app
}

function authCookie(role = 'ADMIN') {
  const token = jwt.sign({ sub: 1, role }, process.env.JWT_SECRET, { expiresIn: '1h' })
  return `ems_token=${token}`
}

describe('EduFlow backend core API', () => {
  test('login returns an authenticated admin', async () => {
    const prisma = createMockPrisma()
    const app = createApp(prisma)
    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@education.uz',
      password: 'Admin123!',
    })
    expect(response.status).toBe(200)
    expect(response.body.user.role).toBe('ADMIN')
  })

  test('student cannot read manager records', async () => {
    const prisma = createMockPrisma()
    prisma.user.findUnique.mockResolvedValue({
      id: 2,
      fullName: 'Test Student',
      email: 'student@education.uz',
      role: 'STUDENT',
    })
    const app = createApp(prisma)
    const response = await request(app)
      .get('/api/v1/managers')
      .set('Cookie', authCookie('STUDENT'))
    expect(response.status).toBe(403)
  })

  test('admin can bulk save attendance with EXCUSED status', async () => {
    const prisma = createMockPrisma()
    prisma.lesson.findUnique.mockResolvedValue({
      id: 1,
      group: { teacherId: 1, teacher: { id: 1 } },
    })
    const app = createApp(prisma)
    const response = await request(app)
      .post('/api/v1/attendance/bulk')
      .set('Cookie', authCookie('ADMIN'))
      .send({
        lessonId: 1,
        records: [{ studentId: 3, status: 'EXCUSED', note: 'Kasallik' }],
      })
    expect(response.status).toBe(200)
    expect(response.body.count).toBe(1)
  })

  test('guest is blocked from protected list endpoint', async () => {
    const app = createApp(createMockPrisma())
    const response = await request(app).get('/api/v1/payments')
    expect(response.status).toBe(401)
  })
})
