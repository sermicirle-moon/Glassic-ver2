import express from 'express';
import type { Request, Response } from 'express';
import { EnrollmentStatus, PostCategory } from '@prisma/client';
import { NotFoundError } from '@xen-tickets/common';
import { prisma } from '../../service/prisma.js';
import { requireStudent } from '../../middlewares/require-student.js';

const router = express.Router();

const VALID_POST_CATEGORIES = new Set<string>(Object.values(PostCategory));

const classifyScore = (avg: number | null): string | null => {
  if (avg === null) return null;
  if (avg >= 9.0) return 'Xuất sắc';
  if (avg >= 8.0) return 'Giỏi';
  if (avg >= 6.5) return 'Khá';
  if (avg >= 5.0) return 'Trung bình';
  return 'Yếu';
};

// HỌC SINH: Lấy bảng điểm các lớp đang theo học / đã có điểm (đồng bộ 4 đầu điểm & trọng số từ giáo viên)
router.get('/api/users/students/me/grades', requireStudent, async (req: Request, res: Response) => {
  const student = await prisma.student.findUnique({
    where: { userId: req.currentUser2!.userId },
    include: {
      enrollments: {
        include: {
          class: {
            include: {
              homeroomTeacher: {
                select: {
                  teacherId: true,
                  teacherName: true,
                },
              },
            },
          },
        },
        orderBy: { joinDate: 'desc' },
      },
      grades: {
        include: {
          class: {
            include: {
              homeroomTeacher: {
                select: {
                  teacherId: true,
                  teacherName: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) {
    throw new NotFoundError();
  }

  const gradeByClass = new Map(student.grades.map((g) => [g.classId, g]));
  const seenClassIds = new Set<string>();

  const buildItem = (
    cls: {
      classId: string;
      className: string;
      grade: string;
      attendanceWeight: number;
      componentWeight: number;
      midtermWeight: number;
      finalWeight: number;
      isGradeLocked: boolean;
      homeroomTeacher?: { teacherName: string } | null;
    },
    enrollmentStatus: EnrollmentStatus,
    grade?: (typeof student.grades)[number]
  ) => {
    const averageScore = grade?.averageScore ?? null;
    return {
      classId: cls.classId,
      className: cls.className,
      grade: cls.grade,
      enrollmentStatus,
      homeroomTeacherName: cls.homeroomTeacher?.teacherName || 'Chưa phân công',
      isGradeLocked: Boolean(cls.isGradeLocked),
      weights: {
        attendanceWeight: cls.attendanceWeight,
        componentWeight: cls.componentWeight,
        midtermWeight: cls.midtermWeight,
        finalWeight: cls.finalWeight,
      },
      attendanceScore: grade?.attendanceScore ?? null,
      componentScore: grade?.componentScore ?? null,
      midtermScore: grade?.midtermScore ?? null,
      finalScore: grade?.finalScore ?? null,
      averageScore,
      classification: grade?.classification || classifyScore(averageScore),
      comment: grade?.comment || '',
      updatedAt: grade?.updatedAt || null,
    };
  };

  const items = student.enrollments.map((enrollment) => {
    seenClassIds.add(enrollment.classId);
    const grade = gradeByClass.get(enrollment.classId);
    return buildItem(enrollment.class, enrollment.status, grade);
  });

  for (const grade of student.grades) {
    if (!seenClassIds.has(grade.classId)) {
      items.push(buildItem(grade.class, EnrollmentStatus.COMPLETED, grade));
    }
  }

  const scoredItems = items.filter((item) => item.averageScore !== null);
  const overallAverage =
    scoredItems.length > 0
      ? Math.round(
          (scoredItems.reduce((sum, item) => sum + (item.averageScore || 0), 0) / scoredItems.length) * 100
        ) / 100
      : null;

  res.send({
    summary: {
      totalClasses: items.length,
      gradedClasses: scoredItems.length,
      overallAverage,
      overallClassification: classifyScore(overallAverage),
    },
    grades: items,
  });
});

// HỌC SINH: Lấy danh sách bài đăng (Thông báo, Tài liệu, Bài tập) của các lớp đang học
router.get('/api/users/students/me/posts', requireStudent, async (req: Request, res: Response) => {
  const classIdFilter = req.query.classId ? String(req.query.classId) : undefined;
  const categoryFilter = req.query.category ? String(req.query.category) : undefined;

  const student = await prisma.student.findUnique({
    where: { userId: req.currentUser2!.userId },
    include: {
      enrollments: {
        where: { status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] } },
        select: { classId: true },
      },
    },
  });

  if (!student) {
    throw new NotFoundError();
  }

  const enrolledClassIds = student.enrollments.map((e) => e.classId);
  if (enrolledClassIds.length === 0) {
    res.send([]);
    return;
  }

  const targetClassIds =
    classIdFilter && classIdFilter !== 'ALL'
      ? enrolledClassIds.filter((id) => id === classIdFilter)
      : enrolledClassIds;

  if (targetClassIds.length === 0) {
    res.send([]);
    return;
  }

  const posts = await prisma.post.findMany({
    where: {
      classId: { in: targetClassIds },
      ...(categoryFilter && categoryFilter !== 'ALL' && VALID_POST_CATEGORIES.has(categoryFilter)
        ? { category: categoryFilter as PostCategory }
        : {}),
    },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
      teacher: {
        select: {
          teacherId: true,
          teacherName: true,
          email: true,
        },
      },
    },
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
  });

  res.send(posts);
});

export { router as studentActivitiesRouter };
