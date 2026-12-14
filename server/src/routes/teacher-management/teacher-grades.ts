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

const classifyScore = (avg: number | null): string | null => {
  if (avg === null) return null;
  if (avg >= 9.0) return 'Xuất sắc';
  if (avg >= 8.0) return 'Giỏi';
  if (avg >= 6.5) return 'Khá';
  if (avg >= 5.0) return 'Trung bình';
  return 'Yếu';
};

const computeWeightedAverage = (
  scores: {
    attendanceScore: number | null;
    componentScore: number | null;
    midtermScore: number | null;
    finalScore: number | null;
  },
  weights: {
    attendanceWeight: number;
    componentWeight: number;
    midtermWeight: number;
    finalWeight: number;
  }
): number | null => {
  // Chỉ chốt điểm tổng kết khi đã có điểm cuối kỳ
  if (scores.finalScore === null || scores.midtermScore === null) {
    return null;
  }

  const pairs: Array<{ score: number; weight: number }> = [];
  if (scores.attendanceScore !== null && weights.attendanceWeight > 0) {
    pairs.push({ score: scores.attendanceScore, weight: weights.attendanceWeight });
  }
  if (scores.componentScore !== null && weights.componentWeight > 0) {
    pairs.push({ score: scores.componentScore, weight: weights.componentWeight });
  }
  if (weights.midtermWeight > 0) {
    pairs.push({ score: scores.midtermScore, weight: weights.midtermWeight });
  }
  if (weights.finalWeight > 0) {
    pairs.push({ score: scores.finalScore, weight: weights.finalWeight });
  }

  const totalWeight = pairs.reduce((acc, p) => acc + p.weight, 0);
  if (totalWeight <= 0) return null;

  const weightedSum = pairs.reduce((acc, p) => acc + p.score * p.weight, 0);
  return Math.round((weightedSum / totalWeight) * 100) / 100;
};

// Helper tổng hợp thống kê chuyên cần theo từng học sinh trong lớp
const buildAttendanceStatsMap = (
  schedules: Array<{
    attendances: Array<{ studentId: string; status: 'PRESENT' | 'ABSENT' | 'EXCUSED' }>;
  }>
) => {
  const totalSchedules = schedules.length;
  const statsMap = new Map<
    string,
    { present: number; excused: number; absent: number; total: number; rate: number | null; autoScore: number | null }
  >();

  if (totalSchedules === 0) {
    return { totalSchedules: 0, statsMap };
  }

  const counts = new Map<string, { present: number; excused: number; absent: number }>();
  for (const sch of schedules) {
    for (const att of sch.attendances) {
      const cur = counts.get(att.studentId) || { present: 0, excused: 0, absent: 0 };
      if (att.status === 'PRESENT') cur.present += 1;
      else if (att.status === 'EXCUSED') cur.excused += 1;
      else cur.absent += 1;
      counts.set(att.studentId, cur);
    }
  }

  for (const [studentId, c] of counts.entries()) {
    const rate = Math.round((c.present / totalSchedules) * 1000) / 10;
    const rawScore = ((c.present * 1.0 + c.excused * 0.5) / totalSchedules) * 10;
    const autoScore = Math.round(rawScore * 100) / 100;
    statsMap.set(studentId, {
      present: c.present,
      excused: c.excused,
      absent: c.absent,
      total: totalSchedules,
      rate,
      autoScore,
    });
  }

  return { totalSchedules, statsMap };
};

// 1. Lấy bảng điểm & thống kê phổ điểm của một lớp giảng viên phụ trách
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
        where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
        include: {
          student: true,
        },
        orderBy: { studentId: 'asc' },
      },
      grades: true,
      schedules: {
        include: {
          attendances: {
            select: { studentId: true, status: true },
          },
        },
      },
    },
  });

  if (!targetClass) {
    throw new NotFoundError();
  }

  if (targetClass.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  const gradeMap = new Map(targetClass.grades.map((g) => [g.studentId, g]));
  const { totalSchedules, statsMap } = buildAttendanceStatsMap(targetClass.schedules);

  const studentGrades = targetClass.enrollments.map((enrollment) => {
    const sid = enrollment.student.studentId;
    const existing = gradeMap.get(sid);
    const attStat = statsMap.get(sid);

    const attendanceScore = existing?.attendanceScore ?? attStat?.autoScore ?? null;
    const averageScore = existing?.averageScore ?? null;
    const classification = existing?.classification ?? classifyScore(averageScore);

    return {
      studentId: sid,
      studentName: enrollment.student.studentName,
      gender: enrollment.student.gender,
      attendanceRate: attStat?.rate ?? null,
      presentCount: attStat?.present ?? 0,
      absentCount: attStat?.absent ?? 0,
      excusedCount: attStat?.excused ?? 0,
      totalSchedules,
      attendanceScore,
      componentScore: existing?.componentScore ?? null,
      midtermScore: existing?.midtermScore ?? null,
      finalScore: existing?.finalScore ?? null,
      averageScore,
      classification,
      isPassed: averageScore !== null ? averageScore >= 5.0 : null,
      comment: existing?.comment || '',
      updatedAt: existing?.updatedAt || null,
    };
  });

  // Tính thẻ thống kê tổng quan lớp
  const gradedList = studentGrades.filter((s) => s.averageScore !== null);
  const classAvg =
    gradedList.length > 0
      ? Math.round((gradedList.reduce((sum, s) => sum + (s.averageScore || 0), 0) / gradedList.length) * 100) / 100
      : null;
  const passedCount = gradedList.filter((s) => (s.averageScore || 0) >= 5.0).length;

  const distribution = {
    'Xuất sắc': 0,
    'Giỏi': 0,
    'Khá': 0,
    'Trung bình': 0,
    'Yếu': 0,
    'Chưa xếp loại': 0,
  };
  for (const s of studentGrades) {
    const key = (s.classification || 'Chưa xếp loại') as keyof typeof distribution;
    if (distribution[key] !== undefined) distribution[key] += 1;
  }

  res.send({
    classInfo: {
      classId: targetClass.classId,
      className: targetClass.className,
      grade: targetClass.grade,
      attendanceWeight: targetClass.attendanceWeight,
      componentWeight: targetClass.componentWeight,
      midtermWeight: targetClass.midtermWeight,
      finalWeight: targetClass.finalWeight,
      isGradeLocked: targetClass.isGradeLocked,
    },
    summary: {
      totalStudents: studentGrades.length,
      gradedCount: gradedList.length,
      classAverage: classAvg,
      passRate: gradedList.length > 0 ? Math.round((passedCount / gradedList.length) * 1000) / 10 : null,
      highestScore: gradedList.length > 0 ? Math.max(...gradedList.map((s) => s.averageScore!)) : null,
      lowestScore: gradedList.length > 0 ? Math.min(...gradedList.map((s) => s.averageScore!)) : null,
      distribution,
    },
    students: studentGrades,
  });
});

// 2. Lưu / Cập nhật bảng điểm cho cả lớp theo trọng số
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
    include: {
      schedules: {
        include: {
          attendances: {
            select: { studentId: true, status: true },
          },
        },
      },
    },
  });

  if (!targetClass) {
    throw new NotFoundError();
  }

  if (targetClass.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  if (targetClass.isGradeLocked) {
    throw new BadRequestError('Sổ điểm của lớp đã được chốt khóa, vui lòng mở khóa trước khi chỉnh sửa');
  }

  const { statsMap } = buildAttendanceStatsMap(targetClass.schedules);
  const weights = {
    attendanceWeight: targetClass.attendanceWeight,
    componentWeight: targetClass.componentWeight,
    midtermWeight: targetClass.midtermWeight,
    finalWeight: targetClass.finalWeight,
  };

  const parsedRecords = records.map((item: {
    studentId: string;
    attendanceScore?: number | string | null;
    componentScore?: number | string | null;
    midtermScore?: number | string | null;
    finalScore?: number | string | null;
    comment?: string;
  }) => {
    if (!item.studentId) {
      throw new BadRequestError('Thiếu mã học sinh trong dữ liệu điểm');
    }

    const sid = String(item.studentId);
    const manualAttendance = parseScore(item.attendanceScore, `Điểm chuyên cần (${sid})`);
    const attendanceScore = manualAttendance !== null ? manualAttendance : (statsMap.get(sid)?.autoScore ?? null);
    const componentScore = parseScore(item.componentScore, `Điểm thành phần (${sid})`);
    const midtermScore = parseScore(item.midtermScore, `Điểm giữa kỳ (${sid})`);
    const finalScore = parseScore(item.finalScore, `Điểm cuối kỳ (${sid})`);

    const averageScore = computeWeightedAverage(
      { attendanceScore, componentScore, midtermScore, finalScore },
      weights
    );
    const classification = classifyScore(averageScore);

    return {
      studentId: sid,
      attendanceScore,
      componentScore,
      midtermScore,
      finalScore,
      averageScore,
      classification,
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
          attendanceScore: rec.attendanceScore,
          componentScore: rec.componentScore,
          midtermScore: rec.midtermScore,
          finalScore: rec.finalScore,
          averageScore: rec.averageScore,
          classification: rec.classification,
          comment: rec.comment,
        },
        create: {
          studentId: rec.studentId,
          classId,
          attendanceScore: rec.attendanceScore,
          componentScore: rec.componentScore,
          midtermScore: rec.midtermScore,
          finalScore: rec.finalScore,
          averageScore: rec.averageScore,
          classification: rec.classification,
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

// 3. Cập nhật cấu hình trọng số điểm của lớp (Tổng 4 trọng số phải bằng 1.0)
router.patch('/api/users/teachers/me/classes/:classId/weights', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const classId = String(req.params.classId);

  const teacher = await prisma.teacher.findUnique({ where: { userId } });
  if (!teacher) throw new NotFoundError();

  const targetClass = await prisma.class.findUnique({ where: { classId } });
  if (!targetClass) throw new NotFoundError();
  if (targetClass.homeroomTeacherId !== teacher.teacherId) throw new NotAuthorizedError();
  if (targetClass.isGradeLocked) {
    throw new BadRequestError('Sổ điểm đã chốt khóa, không thể thay đổi trọng số');
  }

  const attendanceWeight = Number(req.body.attendanceWeight ?? targetClass.attendanceWeight);
  const componentWeight = Number(req.body.componentWeight ?? targetClass.componentWeight);
  const midtermWeight = Number(req.body.midtermWeight ?? targetClass.midtermWeight);
  const finalWeight = Number(req.body.finalWeight ?? targetClass.finalWeight);

  const sum = Math.round((attendanceWeight + componentWeight + midtermWeight + finalWeight) * 1000) / 1000;
  if (sum !== 1) {
    throw new BadRequestError(`Tổng 4 trọng số điểm phải bằng 1.0 (hiện tại là ${sum})`);
  }

  const updated = await prisma.class.update({
    where: { classId },
    data: { attendanceWeight, componentWeight, midtermWeight, finalWeight },
  });

  res.send({
    message: 'Cập nhật trọng số thành công',
    weights: {
      attendanceWeight: updated.attendanceWeight,
      componentWeight: updated.componentWeight,
      midtermWeight: updated.midtermWeight,
      finalWeight: updated.finalWeight,
    },
  });
});

// 4. Chốt khóa / Mở khóa sổ điểm lớp
router.patch('/api/users/teachers/me/classes/:classId/grades/lock', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const classId = String(req.params.classId);
  const isGradeLocked = Boolean(req.body.isGradeLocked);

  const teacher = await prisma.teacher.findUnique({ where: { userId } });
  if (!teacher) throw new NotFoundError();

  const targetClass = await prisma.class.findUnique({ where: { classId } });
  if (!targetClass) throw new NotFoundError();
  if (targetClass.homeroomTeacherId !== teacher.teacherId) throw new NotAuthorizedError();

  const updated = await prisma.class.update({
    where: { classId },
    data: { isGradeLocked },
  });

  res.send({
    message: updated.isGradeLocked ? 'Đã chốt khóa sổ điểm' : 'Đã mở khóa sổ điểm',
    isGradeLocked: updated.isGradeLocked,
  });
});

export { router as teacherGradesRouter };