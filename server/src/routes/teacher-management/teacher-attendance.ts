import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { BadRequestError, NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

const VALID_STATES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;

// 1. Lấy danh sách các buổi học (Schedule) thuộc các lớp giảng viên phụ trách
router.get('/api/users/teachers/me/schedules', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const schedules = await prisma.schedule.findMany({
    where: {
      class: {
        homeroomTeacherId: teacher.teacherId,
      },
    },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
          _count: {
            select: {
              enrollments: {
                where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
              },
            },
          },
        },
      },
      _count: {
        select: {
          attendances: true,
        },
      },
    },
    orderBy: {
      startTime: 'desc',
    },
  });

  res.send(schedules);
});

// 2. Lấy danh sách học sinh và dữ liệu điểm danh của một buổi học cụ thể
router.get('/api/users/teachers/me/schedules/:scheduleId/attendance', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const scheduleId = Number(req.params.scheduleId);

  if (Number.isNaN(scheduleId)) {
    throw new BadRequestError('Mã buổi học không hợp lệ');
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const schedule = await prisma.schedule.findUnique({
    where: { scheduleId },
    include: {
      class: {
        include: {
          enrollments: {
            where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
            include: {
              student: true,
            },
            orderBy: {
              studentId: 'asc',
            },
          },
        },
      },
      attendances: true,
    },
  });

  if (!schedule) {
    throw new NotFoundError();
  }

  if (schedule.class.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  // Ghép danh sách học sinh đang học với bản ghi điểm danh (nếu đã có)
  const attendanceMap = new Map(
    schedule.attendances.map((record) => [record.studentId, record])
  );

  const studentList = schedule.class.enrollments.map((enrollment) => {
    const existingRecord = attendanceMap.get(enrollment.studentId);
    return {
      studentId: enrollment.student.studentId,
      studentName: enrollment.student.studentName,
      gender: enrollment.student.gender,
      dateOfBirth: enrollment.student.dateOfBirth,
      status: existingRecord ? existingRecord.status : 'PRESENT',
      notes: existingRecord?.notes || '',
      recordedAt: existingRecord?.recordedAt || null,
    };
  });

  res.send({
    schedule: {
      scheduleId: schedule.scheduleId,
      lessonTopic: schedule.lessonTopic,
      room: schedule.room,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      classId: schedule.class.classId,
      className: schedule.class.className,
      grade: schedule.class.grade,
      isConfirmed: schedule.attendances.length > 0,
    },
    students: studentList,
  });
});

// 3. Lưu / Xác nhận điểm danh cho cả buổi học
router.post('/api/users/teachers/me/schedules/:scheduleId/attendance', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const scheduleId = Number(req.params.scheduleId);
  const { records, lessonTopic } = req.body;

  if (Number.isNaN(scheduleId)) {
    throw new BadRequestError('Mã buổi học không hợp lệ');
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new BadRequestError('Danh sách điểm danh không được để trống');
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const schedule = await prisma.schedule.findUnique({
    where: { scheduleId },
    include: {
      class: true,
    },
  });

  if (!schedule) {
    throw new NotFoundError();
  }

  if (schedule.class.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  for (const item of records) {
    if (!item.studentId || !VALID_STATES.includes(item.status)) {
      throw new BadRequestError(`Trạng thái điểm danh không hợp lệ cho học sinh ${item.studentId || ''}`);
    }
  }

  const now = new Date();
  const normalizedTopic =
    lessonTopic !== undefined
      ? String(lessonTopic).trim() || null
      : undefined;

  await prisma.$transaction([
    ...(normalizedTopic !== undefined
      ? [
          prisma.schedule.update({
            where: { scheduleId },
            data: { lessonTopic: normalizedTopic },
          }),
        ]
      : []),
    ...records.map((item: { studentId: string; status: 'PRESENT' | 'ABSENT' | 'EXCUSED'; notes?: string }) =>
      prisma.attendanceRecord.upsert({
        where: {
          scheduleId_studentId: {
            scheduleId,
            studentId: String(item.studentId),
          },
        },
        update: {
          status: item.status,
          notes: item.notes ? String(item.notes).trim() : null,
          recordedAt: now,
        },
        create: {
          scheduleId,
          studentId: String(item.studentId),
          status: item.status,
          notes: item.notes ? String(item.notes).trim() : null,
          recordedAt: now,
        },
      })
    ),
  ]);

  res.send({
    message: 'Xác nhận điểm danh thành công',
    recordedAt: now,
    lessonTopic: normalizedTopic !== undefined ? normalizedTopic : schedule.lessonTopic,
  });
});

export { router as teacherAttendanceRouter };