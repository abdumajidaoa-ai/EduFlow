require('dotenv').config()

const bcrypt = require('bcrypt')
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function upsertProfileUser({ email, fullName, phone, role, password }) {
  const passwordHash = await bcrypt.hash(password, 12)
  return prisma.user.upsert({
    where: { email },
    update: { fullName, phone, role, passwordHash },
    create: { email, fullName, phone, role, passwordHash },
  })
}

async function main() {
  const [adminUser, teacherUser, studentUser, parentUser, managerUser] = await Promise.all([
    upsertProfileUser({ email: 'admin@education.uz', fullName: 'Admin Demo', phone: '+998900000001', role: 'ADMIN', password: 'Admin123!' }),
    upsertProfileUser({ email: 'teacher@education.uz', fullName: 'Aziza Karimova', phone: '+998900000002', role: 'TEACHER', password: 'Teacher123!' }),
    upsertProfileUser({ email: 'student@education.uz', fullName: 'Dilshod Rahimov', phone: '+998900000003', role: 'STUDENT', password: 'Student123!' }),
    upsertProfileUser({ email: 'parent@education.uz', fullName: 'Bahrom Rahimov', phone: '+998900000004', role: 'PARENT', password: 'Parent123!' }),
    upsertProfileUser({ email: 'manager@education.uz', fullName: 'Malika Manager', phone: '+998900000005', role: 'MANAGER', password: 'Manager123!' }),
  ])

  const teacher = await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: { bio: 'Matematika va frontend yo‘nalishi ustoz', salary: 7500000, isActive: true },
    create: { userId: teacherUser.id, bio: 'Matematika va frontend yo‘nalishi ustoz', salary: 7500000, isActive: true },
  })
  const student = await prisma.student.upsert({
    where: { userId: studentUser.id },
    update: { birthDate: new Date('2012-05-14'), address: 'Toshkent, O‘zbekiston' },
    create: { userId: studentUser.id, birthDate: new Date('2012-05-14'), address: 'Toshkent, O‘zbekiston' },
  })
  const parent = await prisma.parent.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: { userId: parentUser.id },
  })
  await prisma.manager.upsert({
    where: { userId: managerUser.id },
    update: { department: 'Qabul bo‘limi', isActive: true },
    create: { userId: managerUser.id, department: 'Qabul bo‘limi', isActive: true },
  })

  await prisma.parentStudent.upsert({
    where: { parentId_studentId: { parentId: parent.id, studentId: student.id } },
    update: {},
    create: { parentId: parent.id, studentId: student.id },
  })

  let course = await prisma.course.findFirst({ where: { name: 'Frontend Development' } })
  if (course) {
    course = await prisma.course.update({
      where: { id: course.id },
      data: { description: 'React, JavaScript va zamonaviy web texnologiyalari', price: 1200000, duration: 6 },
    })
  } else {
    course = await prisma.course.create({
      data: { name: 'Frontend Development', description: 'React, JavaScript va zamonaviy web texnologiyalari', price: 1200000, duration: 6 },
    })
  }

  let group = await prisma.group.findFirst({ where: { name: 'Frontend A-1', courseId: course.id, teacherId: teacher.id } })
  if (group) {
    group = await prisma.group.update({ where: { id: group.id }, data: { capacity: 20, status: 'ACTIVE' } })
  } else {
    group = await prisma.group.create({
      data: { name: 'Frontend A-1', courseId: course.id, teacherId: teacher.id, capacity: 20, status: 'ACTIVE' },
    })
  }

  const enrollment = await prisma.enrollment.upsert({
    where: { studentId_groupId: { studentId: student.id, groupId: group.id } },
    update: { status: 'ACTIVE' },
    create: { studentId: student.id, groupId: group.id, status: 'ACTIVE' },
  })

  const lesson = await prisma.lesson.findFirst({
    where: { groupId: group.id, topic: 'React komponentlari' },
  }) || await prisma.lesson.create({
    data: {
      groupId: group.id,
      topic: 'React komponentlari',
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      endsAt: new Date(Date.now() - 23 * 60 * 60 * 1000),
    },
  })

  await prisma.attendance.upsert({
    where: { studentId_lessonId: { studentId: student.id, lessonId: lesson.id } },
    update: { status: 'PRESENT', note: 'Demo davomat' },
    create: { studentId: student.id, lessonId: lesson.id, status: 'PRESENT', note: 'Demo davomat' },
  })

  await prisma.grade.upsert({
    where: { studentId_lessonId: { studentId: student.id, lessonId: lesson.id } },
    update: { value: 92, comment: 'Aʼlo ish' },
    create: { studentId: student.id, lessonId: lesson.id, teacherId: teacher.id, value: 92, comment: 'Aʼlo ish' },
  })

  const demoPayment = await prisma.payment.findFirst({ where: { studentId: student.id, description: 'Demo kurs to‘lovi' } })
  if (demoPayment) {
    await prisma.payment.update({
      where: { id: demoPayment.id },
      data: { enrollmentId: enrollment.id, amount: 1200000, method: 'CARD', status: 'PAID', paidAt: new Date() },
    })
  } else {
    await prisma.payment.create({
      data: { studentId: student.id, enrollmentId: enrollment.id, amount: 1200000, method: 'CARD', status: 'PAID', paidAt: new Date(), description: 'Demo kurs to‘lovi' },
    })
  }

  const homework = await prisma.homework.findFirst({
    where: { lessonId: lesson.id, title: 'Komponentlar amaliyoti' },
  }) || await prisma.homework.create({
    data: {
      lessonId: lesson.id,
      teacherId: teacher.id,
      title: 'Komponentlar amaliyoti',
      description: 'React komponenti yaratish va props orqali maʼlumot uzatish.',
      dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: 'PUBLISHED',
    },
  })
  await prisma.homeworkSubmission.upsert({
    where: { homeworkId_studentId: { homeworkId: homework.id, studentId: student.id } },
    update: { content: 'Demo topshiriq bajarildi.', status: 'SUBMITTED' },
    create: { homeworkId: homework.id, studentId: student.id, content: 'Demo topshiriq bajarildi.', status: 'SUBMITTED' },
  })

  const test = await prisma.test.findFirst({
    where: { title: 'React asoslari', groupId: group.id, teacherId: teacher.id },
  }) || await prisma.test.create({
    data: {
      title: 'React asoslari',
      description: 'React komponentlari va state mavzusi bo‘yicha demo test',
      groupId: group.id,
      teacherId: teacher.id,
      durationMin: 30,
      status: 'PUBLISHED',
      startsAt: new Date(Date.now() - 60 * 60 * 1000),
      endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  })

  let question = await prisma.question.findFirst({ where: { testId: test.id, text: 'Reactda state nima uchun ishlatiladi?' } })
  if (!question) {
    question = await prisma.question.create({
      data: {
        testId: test.id,
        text: 'Reactda state nima uchun ishlatiladi?',
        points: 10,
        position: 1,
        options: {
          create: [
            { text: 'UI ichki maʼlumotini boshqarish', isCorrect: true },
            { text: 'Faqat CSS uslublari uchun', isCorrect: false },
            { text: 'Faylni nusxalash uchun', isCorrect: false },
          ],
        },
      },
      include: { options: true },
    })
  }

  const attempt = await prisma.testAttempt.upsert({
    where: { testId_studentId: { testId: test.id, studentId: student.id } },
    update: { finishedAt: new Date(), score: 10 },
    create: { testId: test.id, studentId: student.id, finishedAt: new Date(), score: 10 },
  })
  const correctOption = await prisma.answerOption.findFirst({ where: { questionId: question.id, isCorrect: true } })
  if (correctOption) {
    await prisma.answer.upsert({
      where: { attemptId_questionId: { attemptId: attempt.id, questionId: question.id } },
      update: { selectedOptionId: correctOption.id },
      create: { attemptId: attempt.id, questionId: question.id, selectedOptionId: correctOption.id },
    })
  }

  const demoNotification = await prisma.notification.findFirst({ where: { userId: studentUser.id, title: 'Demo test natijasi' } })
  if (demoNotification) {
    await prisma.notification.update({
      where: { id: demoNotification.id },
      data: { body: 'React asoslari testi 10 ball bilan yakunlandi.', type: 'TEST', channel: 'IN_APP', isRead: false },
    })
  } else {
    await prisma.notification.create({
      data: { userId: studentUser.id, title: 'Demo test natijasi', body: 'React asoslari testi 10 ball bilan yakunlandi.', type: 'TEST', channel: 'IN_APP' },
    })
  }

  console.log('Demo accounts and linked records are ready.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
