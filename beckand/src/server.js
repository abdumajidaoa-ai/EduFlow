require('dotenv').config()

const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const { PrismaClient } = require('@prisma/client')
const { createApiRouter } = require('./api')

const app = express()
const prisma = new PrismaClient()
const port = Number(process.env.PORT || 4000)
const allowedOrigins = new Set((process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((origin) => origin.trim()))

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be configured in beckand/.env')
}

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters')
}

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    const localDevelopmentOrigin = process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || '')
    if (!origin || allowedOrigins.has(origin) || localDevelopmentOrigin) return callback(null, true)
    callback(new Error('Origin is not allowed by CORS'))
  },
  credentials: true,
}))
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())
const apiRouter = createApiRouter(prisma)
app.use('/api', apiRouter)
app.use('/api/v1', apiRouter)

app.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    next(error)
  }
})

app.use((error, _req, res, _next) => {
  console.error(error)
  if (error.code === 'P2002') {
    return res.status(409).json({ error: 'Bu qiymat allaqachon mavjud.' })
  }
  if (error.code === 'P2003' || error.code === 'P2014') {
    return res.status(409).json({ error: 'Bog‘langan ma’lumotlar sababli amal bajarilmadi.' })
  }
  if (error.code === 'P2025') {
    return res.status(404).json({ error: 'Ma’lumot topilmadi.' })
  }
  res.status(error.status || 500).json({
    error: error.status ? error.message : 'Serverda kutilmagan xatolik yuz berdi.',
  })
})

const server = app.listen(port, () => {
  console.log(`Education Management API listening on http://localhost:${port}`)
})

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
