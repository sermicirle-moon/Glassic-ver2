import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://host.docker.internal:8000';
const MS_PER_DAY = 1000 * 60 * 60 * 24;

type ClassificationKey = 'Xuất sắc' | 'Giỏi' | 'Khá' | 'Trung bình' | 'Yếu' | 'Chưa xếp loại';
const VALID_CLASSIFICATIONS: ClassificationKey[] = [
  'Xuất sắc',
  'Giỏi',
  'Khá',
  'Trung bình',
  'Yếu',
  'Chưa xếp loại',
];

interface MlPredictionItem {
  studentId: string;
  failProbability: number;
  isAtRisk: boolean;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  reasons: string[];
}

const computeAgeBand = (dobStr: string | null | undefined): number => {
  if (!dobStr) return 0;
  const parsed = new Date(dobStr);
  if (Number.isNaN(parsed.getTime())) return 0;
  const age = Math.floor((Date.now() - parsed.getTime()) / (MS_PER_DAY * 365.25));
  if (age >= 55) return 2;
  if (age >= 35) return 1;
  return 0;
};

// Chỉ tính điểm quá trình trong 12 tuần đầu (loại bỏ finalScore để chống rò rỉ dữ liệu tương lai)
const computeInterimScore100 = (
  grade: {
    attendanceScore: number | null;
    componentScore: number | null;
    midtermScore: number | null;
  } | undefined,
  weights: {
    attendanceWeight: number;
    componentWeight: number;
    midtermWeight: number;
  }
): number | null => {
  if (!grade) return null;

  const items: Array<{ score: number; weight: number }> = [];
  if (grade.attendanceScore !== null && weights.attendanceWeight > 0) {
    items.push({ score: grade.attendanceScore, weight: weights.attendanceWeight });
  }
  if (grade.componentScore !== null && weights.componentWeight > 0) {
    items.push({ score: grade.componentScore, weight: weights.componentWeight });
  }
  if (grade.midtermScore !== null && weights.midtermWeight > 0) {
    items.push({ score: grade.midtermScore, weight: weights.midtermWeight });
  }

  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return null;

  const avg10 = items.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight;
  return Math.round(avg10 * 10 * 100) / 100; // Nhân 10 để khớp thang 0-100 của OULAD
};

// API Báo cáo thống kê & Dự đoán Đậu/Rớt 12 tuần cho lớp học
router.get('/api/users/teachers/me/classes/:classId/analytics', requireTeacher, async (req: Request, res: Response) => {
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
        include: { student: true },
        orderBy: { studentId: 'asc' },
      },
      grades: true,
      schedules: {
        include: {
          attendances: {
            select: { studentId: true, status: true },
          },
        },
        orderBy: { startTime: 'asc' },
      },
      posts: {
        select: {
          id: true,
          title: true,
          category: true,
          clicks: {
            select: {
              studentId: true,
              actionType: true,
              createdAt: true,
            },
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

  const startDate = targetClass.startDate ?? targetClass.createdAt;
  const totalStudents = targetClass.enrollments.length;

  // Tính số tuần thực tế đã diễn ra (tối đa 12 tuần); tuần chưa tới để null để XGBoost nhận diện NaN
  const elapsedDays = Math.max(0, Math.floor((Date.now() - startDate.getTime()) / MS_PER_DAY));
  const elapsedWeeks = Math.min(12, Math.floor(elapsedDays / 7) + 1);

  // 1. Gom lượt click theo từng tuần (Tuần 1 -> Tuần 12) cho mỗi học sinh
  const weeklyClicksByStudent = new Map<string, Array<number | null>>();
  for (const enr of targetClass.enrollments) {
    const initialWeeks = Array.from({ length: 12 }, (_, idx) => (idx < elapsedWeeks ? 0 : null));
    weeklyClicksByStudent.set(enr.studentId, initialWeeks);
  }

  for (const post of targetClass.posts) {
    for (const click of post.clicks) {
      const arr = weeklyClicksByStudent.get(click.studentId);
      if (!arr) continue;
      const diffDays = Math.floor((click.createdAt.getTime() - startDate.getTime()) / MS_PER_DAY);
      const weekIdx = Math.floor(diffDays / 7);
      if (diffDays >= 0 && weekIdx >= 0 && weekIdx < elapsedWeeks) {
        arr[weekIdx] = (arr[weekIdx] ?? 0) + 1;
      }
    }
  }

  // 2. Chỉ thống kê trên các buổi học ĐÃ CÓ DỮ LIỆU ĐIỂM DANH
  const recordedSchedules = targetClass.schedules.filter((sch) => sch.attendances.length > 0);
  const attendanceCountMap = new Map<string, { present: number; excused: number; absent: number }>();

  const weeklyAttendanceTrend = recordedSchedules.slice(0, 12).map((sch, idx) => {
    let present = 0;
    let excused = 0;
    let absent = 0;

    for (const att of sch.attendances) {
      const cur = attendanceCountMap.get(att.studentId) || { present: 0, excused: 0, absent: 0 };
      if (att.status === 'PRESENT') {
        present += 1;
        cur.present += 1;
      } else if (att.status === 'EXCUSED') {
        excused += 1;
        cur.excused += 1;
      } else {
        absent += 1;
        cur.absent += 1;
      }
      attendanceCountMap.set(att.studentId, cur);
    }

    const recorded = present + excused + absent;
    const effective = present + excused * 0.5;
    const rate = recorded > 0 ? Math.round((effective / recorded) * 1000) / 10 : 0;

    return {
      week: idx + 1,
      lessonTopic: sch.lessonTopic || `Buổi ${idx + 1}`,
      date: sch.startTime,
      present,
      excused,
      absent,
      attendanceRate: rate,
    };
  });

  // 3. Chỉ tính đầu điểm đã triển khai chính thức (>= 50% sĩ số lớp có điểm) trong 12 tuần đầu
  const minGradedThreshold = Math.max(1, Math.ceil(totalStudents * 0.5));
  const hasAnyComponent =
    targetClass.grades.filter((g) => g.componentScore !== null).length >= minGradedThreshold;
  const hasAnyMidterm =
    targetClass.grades.filter((g) => g.midtermScore !== null).length >= minGradedThreshold;
  const expectedAssessmentCount = (hasAnyComponent ? 1 : 0) + (hasAnyMidterm ? 1 : 0);

  const gradeMap = new Map(targetClass.grades.map((g) => [g.studentId, g]));
  const weights = {
    attendanceWeight: targetClass.attendanceWeight,
    componentWeight: targetClass.componentWeight,
    midtermWeight: targetClass.midtermWeight,
  };

  // 4. Chuẩn bị payload gửi sang dịch vụ Python FastAPI
  const mlPayloadStudents = targetClass.enrollments.map((enr) => {
    const sid = enr.studentId;
    const g = gradeMap.get(sid);
    const weeklyClicks = weeklyClicksByStudent.get(sid) || Array(12).fill(null);
    const regDays = Math.floor((enr.joinDate.getTime() - startDate.getTime()) / MS_PER_DAY);

    let dueSubmissionCount = 0;
    if (hasAnyComponent && g?.componentScore !== null && g?.componentScore !== undefined) dueSubmissionCount += 1;
    if (hasAnyMidterm && g?.midtermScore !== null && g?.midtermScore !== undefined) dueSubmissionCount += 1;

    return {
      studentId: sid,
      gender: enr.student.gender,
      ageBand: computeAgeBand(enr.student.dateOfBirth),
      dateRegistration: regDays,
      weeklyClicks,
      clickScaleFactor: 15.0,
      weightedAverageScore: computeInterimScore100(g, weights),
      expectedAssessmentCount,
      dueSubmissionCount,
      lateSubmissionCount: 0,
      avgDaysLate: null,
    };
  });

  // 5. Gọi API dự đoán Python (có fallback nếu service chưa khởi động)
  let mlServiceOnline = false;
  let threshold = 44.0;
  const predictionMap = new Map<string, MlPredictionItem>();

  try {
    const mlRes = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ students: mlPayloadStudents }),
      signal: AbortSignal.timeout(4000),
    });

    if (mlRes.ok) {
      const mlData = (await mlRes.json()) as {
        threshold?: number;
        predictions?: MlPredictionItem[];
      };
      mlServiceOnline = true;
      if (typeof mlData.threshold === 'number') {
        threshold = mlData.threshold;
      }
      for (const pred of mlData.predictions || []) {
        predictionMap.set(pred.studentId, pred);
      }
    }
  } catch {
    mlServiceOnline = false;
  }

  // 6. Hợp nhất kết quả từng học sinh & thống kê toàn lớp
  const distribution: Record<ClassificationKey, number> = {
    'Xuất sắc': 0,
    'Giỏi': 0,
    'Khá': 0,
    'Trung bình': 0,
    'Yếu': 0,
    'Chưa xếp loại': 0,
  };

  let sumAttendanceRate = 0;
  let countAttendanceStudents = 0;
  let sumMidterm = 0;
  let countMidterm = 0;

  const studentAnalytics = targetClass.enrollments.map((enr) => {
    const sid = enr.studentId;
    const g = gradeMap.get(sid);
    const att = attendanceCountMap.get(sid) || { present: 0, excused: 0, absent: 0 };
    const weeklyClicks = weeklyClicksByStudent.get(sid) || Array(12).fill(null);
    const totalClicks = weeklyClicks.reduce((a: number, b) => a + (b ?? 0), 0);
    const activeWeeks = weeklyClicks.filter((c) => (c ?? 0) > 0).length;

    const studentRecordedCount = att.present + att.excused + att.absent;
    const effectivePresent = att.present + att.excused * 0.5;
    const attendanceRate =
      studentRecordedCount > 0
        ? Math.round((effectivePresent / studentRecordedCount) * 1000) / 10
        : null;

    if (attendanceRate !== null) {
      sumAttendanceRate += attendanceRate;
      countAttendanceStudents += 1;
    }
    if (g?.midtermScore !== null && g?.midtermScore !== undefined) {
      sumMidterm += g.midtermScore;
      countMidterm += 1;
    }

    const rawLabel = g?.classification || 'Chưa xếp loại';
    const clsLabel: ClassificationKey = VALID_CLASSIFICATIONS.includes(rawLabel as ClassificationKey)
      ? (rawLabel as ClassificationKey)
      : 'Chưa xếp loại';
    distribution[clsLabel] += 1;

    // Nếu ML service offline, dùng đánh giá cảnh báo sơ bộ từ chuyên cần & điểm giữa kỳ
    let pred = predictionMap.get(sid);
    if (!pred) {
      const reasons: string[] = [];
      let heuristicProb = 15.0;
      if (attendanceRate !== null && attendanceRate < 75) {
        heuristicProb += 35.0;
        reasons.push(`Chuyên cần thấp (${attendanceRate}%)`);
      }
      if (g?.midtermScore !== null && g?.midtermScore !== undefined && g.midtermScore < 5) {
        heuristicProb += 35.0;
        reasons.push(`Điểm giữa kỳ thấp (${g.midtermScore}/10)`);
      }
      if (elapsedWeeks >= 4 && activeWeeks <= Math.floor(elapsedWeeks / 2)) {
        heuristicProb += 15.0;
        reasons.push(`Ít tương tác bài đăng (${activeWeeks}/${elapsedWeeks} tuần)`);
      }
      heuristicProb = Math.min(heuristicProb, 95.0);
      pred = {
        studentId: sid,
        failProbability: heuristicProb,
        isAtRisk: heuristicProb >= threshold,
        riskLevel: heuristicProb >= 65 ? 'HIGH' : heuristicProb >= threshold ? 'MEDIUM' : 'LOW',
        reasons,
      };
    }

    return {
      studentId: sid,
      studentName: enr.student.studentName,
      gender: enr.student.gender,
      attendanceRate,
      presentCount: att.present,
      excusedCount: att.excused,
      absentCount: att.absent,
      totalSchedules: studentRecordedCount,
      totalClicks,
      activeWeeks,
      weeklyClicks: weeklyClicks.map((c) => c ?? 0),
      componentScore: g?.componentScore ?? null,
      midtermScore: g?.midtermScore ?? null,
      finalScore: g?.finalScore ?? null,
      averageScore: g?.averageScore ?? null,
      classification: clsLabel,
      failProbability: pred.failProbability,
      isAtRisk: pred.isAtRisk,
      riskLevel: pred.riskLevel,
      reasons: pred.reasons,
    };
  });

  // Sắp xếp ưu tiên học sinh có nguy cơ rớt cao lên đầu bảng cảnh báo
  const sortedStudents = [...studentAnalytics].sort((a, b) => b.failProbability - a.failProbability);

  const highRiskCount = sortedStudents.filter((s) => s.riskLevel === 'HIGH').length;
  const mediumRiskCount = sortedStudents.filter((s) => s.riskLevel === 'MEDIUM').length;
  const atRiskCount = sortedStudents.filter((s) => s.isAtRisk).length;

  res.send({
    mlServiceOnline,
    threshold,
    elapsedWeeks,
    classInfo: {
      classId: targetClass.classId,
      className: targetClass.className,
      grade: targetClass.grade,
      startDate,
    },
    kpis: {
      totalStudents,
      avgAttendanceRate:
        countAttendanceStudents > 0
          ? Math.round((sumAttendanceRate / countAttendanceStudents) * 10) / 10
          : null,
      avgMidtermScore:
        countMidterm > 0 ? Math.round((sumMidterm / countMidterm) * 100) / 100 : null,
      atRiskCount,
      highRiskCount,
      mediumRiskCount,
      atRiskRate: totalStudents > 0 ? Math.round((atRiskCount / totalStudents) * 1000) / 10 : 0,
    },
    charts: {
      scoreDistribution: Object.entries(distribution).map(([label, count]) => ({ label, count })),
      weeklyAttendanceTrend,
    },
    students: sortedStudents,
  });
});

export { router as teacherAnalyticsRouter };