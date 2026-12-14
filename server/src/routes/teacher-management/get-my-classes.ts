import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

// 1. Lấy danh sách các lớp mà giảng viên đang phụ trách
router.get('/api/users/teachers/me/classes', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const classes = await prisma.class.findMany({
    where: {
      homeroomTeacherId: teacher.teacherId,
    },
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
          },
        },
      },
    },
    orderBy: { classId: 'asc' },
  });

  res.send(classes);
});

// 2. Lấy chi tiết 1 lớp kèm danh sách học sinh của lớp đó
router.get('/api/users/teachers/me/classes/:classId/students', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const { classId } = req.params;

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const targetClass = await prisma.class.findUnique({
    where: { classId: String(classId) },
    include: {
      enrollments: {
        include: {
          student: true,
        },
        orderBy: { studentId: 'asc' },
      },
    },
  });

  if (!targetClass) {
    throw new NotFoundError();
  }

  if (targetClass.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  res.send(targetClass);
});

export { router as getMyClassesRouter };