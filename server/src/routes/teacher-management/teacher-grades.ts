import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { BadRequestError, NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

const parseScore = (raw: unknown, label: string): number | null => {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return null;
  }
  const num = Number(raw);
  if (Number.isNaN(num) || num < 0 || num > 10) {
    throw new BadRequestError(`${label} phải là số nằm trong khoảng từ 0 đến 10`);
  }
  return Math.round(num * 100) / 100;
};

// 1. Lấy bảng điểm của một lớp giảng viên phụ trách
router.get('/api/users/teachers/me/classes/:classId/grades', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const classId = String(req.params.classId);

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const targetClass = await prisma.class.findUnique({
    where: { classId },
    include: {
      enrollments: {
        where: { status: 'ACTIVE' },
        include: {
          student: true,
        },
        orderBy: { studentId: 'asc' },
      },
      grades: true,
    },
  });

  if (!targetClass) {
    throw new NotFoundError();
  }

  if (targetClass.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  const gradeMap = new Map(
    targetClass.grades.map((g) => [g.studentId, g])
  );

  const studentGrades = targetClass.enrollments.map((enrollment) => {
    const existing = gradeMap.get(enrollment.studentId);
    return {
      studentId: enrollment.student.studentId,
      studentName: enrollment.student.studentName,
      gender: enrollment.student.gender,
      midtermScore: existing?.midtermScore ?? null,
      finalScore: existing?.finalScore ?? null,
      averageScore: existing?.averageScore ?? null,
      comment: existing?.comment || '',
      updatedAt: existing?.updatedAt || null,
    };
  });

  res.send({
    classInfo: {
      classId: targetClass.classId,
      className: targetClass.className,
      grade: targetClass.grade,
    },
    students: studentGrades,
  });
});

// 2. Lưu / Cập nhật bảng điểm cho cả lớp (Giữa kỳ 30% - Cuối kỳ 70%)
router.post('/api/users/teachers/me/classes/:classId/grades', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const classId = String(req.params.classId);
  const { records } = req.body;

  if (!Array.isArray(records) || records.length === 0) {
    throw new BadRequestError('Danh sách điểm học sinh không được để trống');
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const targetClass = await prisma.class.findUnique({
    where: { classId },
  });

  if (!targetClass) {
    throw new NotFoundError();
  }

  if (targetClass.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  const parsedRecords = records.map((item: {
    studentId: string;
    midtermScore?: number | string | null;
    finalScore?: number | string | null;
    comment?: string;
  }) => {
    if (!item.studentId) {
      throw new BadRequestError('Thiếu mã học sinh trong dữ liệu điểm');
    }

    const midtermScore = parseScore(item.midtermScore, `Điểm giữa kỳ (${item.studentId})`);
    const finalScore = parseScore(item.finalScore, `Điểm cuối kỳ (${item.studentId})`);

    const averageScore =
      midtermScore !== null && finalScore !== null
        ? Math.round((midtermScore * 0.3 + finalScore * 0.7) * 100) / 100
        : null;

    return {
      studentId: String(item.studentId),
      midtermScore,
      finalScore,
      averageScore,
      comment: item.comment ? String(item.comment).trim() : null,
    };
  });

  await prisma.$transaction(
    parsedRecords.map((rec) =>
      prisma.grade.upsert({
        where: {
          studentId_classId: {
            studentId: rec.studentId,
            classId,
          },
        },
        update: {
          midtermScore: rec.midtermScore,
          finalScore: rec.finalScore,
          averageScore: rec.averageScore,
          comment: rec.comment,
        },
        create: {
          studentId: rec.studentId,
          classId,
          midtermScore: rec.midtermScore,
          finalScore: rec.finalScore,
          averageScore: rec.averageScore,
          comment: rec.comment,
        },
      })
    )
  );

  res.send({
    message: 'Lưu bảng điểm thành công',
    grades: parsedRecords,
  });
});

export { router as teacherGradesRouter };