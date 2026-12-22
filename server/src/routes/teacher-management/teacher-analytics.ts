import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { requireStudent } from '../../middlewares/require-student.js';
import { NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

const ML_SERVICE_URL = (process.env.ML_SERVICE_URL || 'http://host.docker.internal:8000')
  .trim()
  .replace(/\/predict\/?$/i, '')
  .replace(/\/+$/, '');
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const CLICK_SCALE_FACTOR = 15.0;

type ClassificationKey = 'Xuất sắc' | 'Giỏi' | 'Khá' | 'Trung bình' | 'Yếu' | 'Chưa xếp loại';
const VALID_CLASSIFICATIONS: ClassificationKey[] = [
  'Xuất sắc',
  'Giỏi',
  'Khá',
  'Trung bình',
  'Yếu',
  'Chưa xếp loại',
];

type ExplainSource = 'TREESHAP' | 'RULE_ATTENDANCE';

interface MlReasonDetail {
  feature: string;
  label: string;
  displayValue: number | string | null;
  modelValue: number | string | null;
  shapLogOdds: number | null;
  estimatedImpactPct: number;
  actionable: boolean;
  source?: ExplainSource;
}

interface StudentNotificationItem {
  feature: string;
  label: string;
  impactPct: number;
  source?: ExplainSource;
  issue: string;
  action: string;
}

interface StudentNotification {
  sendWarning: boolean;
  title: string;
  message: string;
  items: StudentNotificationItem[];
}

interface MlPredictionItem {
  studentId: string;
  failProbability: number;
  mlFailProbability?: number | null;
  attendanceRiskBonus?: number;
  isAtRisk: boolean;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  hiddenRiskFlag?: boolean;
  baseLogOdds?: number;
  reasons: string[];
  teacherReasons?: MlReasonDetail[];
  protectiveFactors?: MlReasonDetail[];
  studentNotification?: StudentNotification;
}

interface InterimGradeShape {
  attendanceScore: number | null;
  componentScore: number | null;
  midtermScore: number | null;
}

interface InterimWeights {
  attendanceWeight: number;
  componentWeight: number;
  midtermWeight: number;
}

interface AttendanceCounts {
  present: number;
  excused: number;
  absent: number;
}

const computeAgeBand = (dobStr: string | Date | null | undefined): number => {
  if (!dobStr) return 0;
  const parsed = new Date(dobStr);
  if (Number.isNaN(parsed.getTime())) return 0;
  const age = Math.floor((Date.now() - parsed.getTime()) / (MS_PER_DAY * 365.25));
  if (age >= 55) return 2;
  if (age >= 35) return 1;
  return 0;
};

const getElapsedWeeks = (startDate: Date): number => {
  const elapsedDays = Math.max(0, Math.floor((Date.now() - startDate.getTime()) / MS_PER_DAY));
  return Math.min(12, Math.floor(elapsedDays / 7) + 1);
};

const tallyAttendance = (current: AttendanceCounts, status: string): AttendanceCounts => {
  if (status === 'PRESENT') {
    current.present += 1;
  } else if (status === 'EXCUSED') {
    current.excused += 1;
  } else {
    current.absent += 1;
  }
  return current;
};

const computeAttendanceMetrics = (att: AttendanceCounts) => {
  const totalSchedules = att.present + att.excused + att.absent;
  const effectivePresent = att.present + att.excused * 0.5;
  const attendanceRate =
    totalSchedules > 0
      ? Math.round((effectivePresent / totalSchedules) * 1000) / 10
      : null;

  return {
    presentCount: att.present,
    excusedCount: att.excused,
    absentCount: att.absent,
    totalSchedules,
    attendanceRate,
  };
};

// Chỉ tính điểm quá trình trong 12 tuần đầu (loại bỏ finalScore để chống rò rỉ dữ liệu tương lai)
const computeInterimScore100 = (
  grade: InterimGradeShape | undefined,
  weights: InterimWeights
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

const getAssessmentMeta = (
  totalStudents: number,
  grades: Array<{ componentScore: number | null; midtermScore: number | null }>
) => {
  const minGradedThreshold = Math.max(1, Math.ceil(totalStudents * 0.5));
  const hasAnyComponent = grades.filter((g) => g.componentScore !== null).length >= minGradedThreshold;
  const hasAnyMidterm = grades.filter((g) => g.midtermScore !== null).length >= minGradedThreshold;
  const expectedAssessmentCount = (hasAnyComponent ? 1 : 0) + (hasAnyMidterm ? 1 : 0);
  return { hasAnyComponent, hasAnyMidterm, expectedAssessmentCount };
};

const buildMlStudentPayload = (params: {
  studentId: string;
  gender: string | null | undefined;
  dateOfBirth: string | Date | null | undefined;
  joinDate: Date;
  startDate: Date;
  weeklyClicks: Array<number | null>;
  grade: InterimGradeShape | undefined;
  weights: InterimWeights;
  hasAnyComponent: boolean;
  hasAnyMidterm: boolean;
  expectedAssessmentCount: number;
  attendance: AttendanceCounts;
}) => {
  const {
    studentId,
    gender,
    dateOfBirth,
    joinDate,
    startDate,
    weeklyClicks,
    grade,
    weights,
    hasAnyComponent,
    hasAnyMidterm,
    expectedAssessmentCount,
    attendance,
  } = params;

  const regDays = Math.floor((joinDate.getTime() - startDate.getTime()) / MS_PER_DAY);

  let dueSubmissionCount = 0;
  if (hasAnyComponent && grade?.componentScore !== null && grade?.componentScore !== undefined) {
    dueSubmissionCount += 1;
  }
  if (hasAnyMidterm && grade?.midtermScore !== null && grade?.midtermScore !== undefined) {
    dueSubmissionCount += 1;
  }

  const { presentCount, excusedCount, absentCount, totalSchedules, attendanceRate } =
    computeAttendanceMetrics(attendance);

  return {
    studentId,
    gender: gender ?? null,
    ageBand: computeAgeBand(dateOfBirth),
    dateRegistration: regDays,
    weeklyClicks,
    clickScaleFactor: CLICK_SCALE_FACTOR,
    weightedAverageScore: computeInterimScore100(grade, weights),
    expectedAssessmentCount,
    dueSubmissionCount,
    // Truyền điểm danh để app.py áp dụng quy tắc if-else riêng (đã bỏ trường nộp muộn)
    attendanceRate,
    presentCount,
    excusedCount,
    absentCount,
    totalSchedules,
  };
};

// API Báo cáo thống kê & Dự đoán Đậu/Rớt 12 tuần cho giáo viên
router.get(
  '/api/users/teachers/me/classes/:classId/analytics',
  requireTeacher,
  async (req: Request, res: Response) => {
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
    const elapsedWeeks = getElapsedWeeks(startDate);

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

    // 2. Gom điểm danh trên TOÀN BỘ các buổi đã có dữ liệu (biểu đồ vẫn hiển thị 12 buổi đầu)
    const recordedSchedules = targetClass.schedules.filter((sch) => sch.attendances.length > 0);
    const attendanceCountMap = new Map<string, AttendanceCounts>();

    for (const sch of recordedSchedules) {
      for (const att of sch.attendances) {
        const cur = attendanceCountMap.get(att.studentId) || { present: 0, excused: 0, absent: 0 };
        tallyAttendance(cur, att.status);
        attendanceCountMap.set(att.studentId, cur);
      }
    }

    const weeklyAttendanceTrend = recordedSchedules.slice(0, 12).map((sch, idx) => {
      const counts: AttendanceCounts = { present: 0, excused: 0, absent: 0 };
      for (const att of sch.attendances) {
        tallyAttendance(counts, att.status);
      }

      const recorded = counts.present + counts.excused + counts.absent;
      const effective = counts.present + counts.excused * 0.5;
      const rate = recorded > 0 ? Math.round((effective / recorded) * 1000) / 10 : 0;

      return {
        week: idx + 1,
        lessonTopic: sch.lessonTopic || `Buổi ${idx + 1}`,
        date: sch.startTime,
        present: counts.present,
        excused: counts.excused,
        absent: counts.absent,
        attendanceRate: rate,
      };
    });

    // 3. Chỉ tính đầu điểm đã triển khai chính thức (>= 50% sĩ số lớp có điểm) trong 12 tuần đầu
    const { hasAnyComponent, hasAnyMidterm, expectedAssessmentCount } = getAssessmentMeta(
      totalStudents,
      targetClass.grades
    );

    const gradeMap = new Map(targetClass.grades.map((g) => [g.studentId, g]));
    const weights: InterimWeights = {
      attendanceWeight: targetClass.attendanceWeight,
      componentWeight: targetClass.componentWeight,
      midtermWeight: targetClass.midtermWeight,
    };

    // 4. Chuẩn bị payload gửi sang dịch vụ Python FastAPI
    const mlPayloadStudents = targetClass.enrollments.map((enr) =>
      buildMlStudentPayload({
        studentId: enr.studentId,
        gender: enr.student.gender,
        dateOfBirth: enr.student.dateOfBirth,
        joinDate: enr.joinDate,
        startDate,
        weeklyClicks: weeklyClicksByStudent.get(enr.studentId) || Array(12).fill(null),
        grade: gradeMap.get(enr.studentId),
        weights,
        hasAnyComponent,
        hasAnyMidterm,
        expectedAssessmentCount,
        attendance: attendanceCountMap.get(enr.studentId) || { present: 0, excused: 0, absent: 0 },
      })
    );

    // 5. Gọi API dự đoán Python (có fallback nếu service chưa khởi động)
    let mlServiceOnline = false;
    let threshold = 44.0;
    const predictionMap = new Map<string, MlPredictionItem>();

    try {
      const mlRes = await fetch(`${ML_SERVICE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: mlPayloadStudents }),
        signal: AbortSignal.timeout(5000),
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Teacher Analytics] ML service offline:', msg);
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
      const attMetrics = computeAttendanceMetrics(att);
      const weeklyClicks = weeklyClicksByStudent.get(sid) || Array(12).fill(null);
      const totalClicks = weeklyClicks.reduce((a: number, b) => a + (b ?? 0), 0);
      const activeWeeks = weeklyClicks.filter((c) => (c ?? 0) > 0).length;

      if (attMetrics.attendanceRate !== null) {
        sumAttendanceRate += attMetrics.attendanceRate;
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
        if (attMetrics.attendanceRate !== null && attMetrics.attendanceRate < 75) {
          heuristicProb += 35.0;
          reasons.push(`Chuyên cần thấp (${attMetrics.attendanceRate}%)`);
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
          mlFailProbability: null,
          attendanceRiskBonus: 0,
          isAtRisk: heuristicProb >= threshold,
          riskLevel: heuristicProb >= 65 ? 'HIGH' : heuristicProb >= threshold ? 'MEDIUM' : 'LOW',
          hiddenRiskFlag: false,
          reasons,
          teacherReasons: [],
          protectiveFactors: [],
        };
      }

      return {
        studentId: sid,
        studentName: enr.student.studentName,
        gender: enr.student.gender,
        ...attMetrics,
        totalClicks,
        activeWeeks,
        weeklyClicks: weeklyClicks.map((c) => c ?? 0),
        componentScore: g?.componentScore ?? null,
        midtermScore: g?.midtermScore ?? null,
        finalScore: g?.finalScore ?? null,
        averageScore: g?.averageScore ?? null,
        classification: clsLabel,
        failProbability: pred.failProbability,
        mlFailProbability: pred.mlFailProbability ?? null,
        attendanceRiskBonus: pred.attendanceRiskBonus ?? 0,
        isAtRisk: pred.isAtRisk,
        riskLevel: pred.riskLevel,
        hiddenRiskFlag: Boolean(pred.hiddenRiskFlag),
        reasons: pred.reasons,
        teacherReasons: pred.teacherReasons || [],
        protectiveFactors: pred.protectiveFactors || [],
        studentNotification: pred.studentNotification || null,
      };
    });

    // Sắp xếp ưu tiên học sinh có nguy cơ rớt cao lên đầu bảng cảnh báo
    const sortedStudents = [...studentAnalytics].sort((a, b) => b.failProbability - a.failProbability);

    const highRiskCount = sortedStudents.filter((s) => s.riskLevel === 'HIGH').length;
    const mediumRiskCount = sortedStudents.filter((s) => s.riskLevel === 'MEDIUM').length;
    const atRiskCount = sortedStudents.filter((s) => s.isAtRisk).length;
    const hiddenRiskCount = sortedStudents.filter((s) => s.hiddenRiskFlag).length;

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
        hiddenRiskCount,
        atRiskRate: totalStudents > 0 ? Math.round((atRiskCount / totalStudents) * 1000) / 10 : 0,
      },
      charts: {
        scoreDistribution: Object.entries(distribution).map(([label, count]) => ({ label, count })),
        weeklyAttendanceTrend,
      },
      students: sortedStudents,
    });
  }
);

// API Cảnh báo học tập sớm (TreeSHAP + Quy tắc điểm danh) cho riêng học sinh đang đăng nhập
router.get(
  '/api/users/students/me/classes/:classId/risk-warning',
  requireStudent,
  async (req: Request, res: Response) => {
    const userId = req.currentUser2!.userId;
    const classId = String(req.params.classId);

    const student = await prisma.student.findFirst({
      where: { userId },
      select: {
        studentId: true,
        gender: true,
        dateOfBirth: true,
      },
    });

    if (!student) {
      throw new NotFoundError();
    }

    const targetClass = await prisma.class.findUnique({
      where: { classId },
      include: {
        enrollments: {
          where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
          select: {
            studentId: true,
            joinDate: true,
          },
        },
        grades: {
          select: {
            studentId: true,
            attendanceScore: true,
            componentScore: true,
            midtermScore: true,
          },
        },
        schedules: {
          select: {
            attendances: {
              where: { studentId: student.studentId },
              select: { status: true },
            },
          },
        },
        posts: {
          select: {
            clicks: {
              where: { studentId: student.studentId },
              select: { createdAt: true },
            },
          },
        },
      },
    });

    if (!targetClass) {
      throw new NotFoundError();
    }

    // Xác minh học sinh đang thuộc lớp này (chặn xem chéo lớp)
    const myEnrollment = targetClass.enrollments.find((enr) => enr.studentId === student.studentId);
    if (!myEnrollment) {
      throw new NotAuthorizedError();
    }

    const startDate = targetClass.startDate ?? targetClass.createdAt;
    const elapsedWeeks = getElapsedWeeks(startDate);

    // Tuần đã diễn ra khởi tạo 0; tuần chưa học tới giữ null để XGBoost nhận diện NaN
    const weeklyClicks: Array<number | null> = Array.from({ length: 12 }, (_, idx) =>
      idx < elapsedWeeks ? 0 : null
    );
    for (const post of targetClass.posts) {
      for (const click of post.clicks) {
        const diffDays = Math.floor((click.createdAt.getTime() - startDate.getTime()) / MS_PER_DAY);
        const weekIdx = Math.floor(diffDays / 7);
        if (diffDays >= 0 && weekIdx >= 0 && weekIdx < elapsedWeeks) {
          weeklyClicks[weekIdx] = (weeklyClicks[weekIdx] ?? 0) + 1;
        }
      }
    }

    // Gom điểm danh của riêng học sinh này để app.py áp dụng quy tắc chuyên cần
    const myAttendance: AttendanceCounts = { present: 0, excused: 0, absent: 0 };
    for (const sch of targetClass.schedules) {
      for (const att of sch.attendances) {
        tallyAttendance(myAttendance, att.status);
      }
    }
    const myAttendanceMetrics = computeAttendanceMetrics(myAttendance);

    const { hasAnyComponent, hasAnyMidterm, expectedAssessmentCount } = getAssessmentMeta(
      targetClass.enrollments.length,
      targetClass.grades
    );
    const myGrade = targetClass.grades.find((g) => g.studentId === student.studentId);

    const payloadStudent = buildMlStudentPayload({
      studentId: student.studentId,
      gender: student.gender,
      dateOfBirth: student.dateOfBirth,
      joinDate: myEnrollment.joinDate,
      startDate,
      weeklyClicks,
      grade: myGrade,
      weights: {
        attendanceWeight: targetClass.attendanceWeight,
        componentWeight: targetClass.componentWeight,
        midtermWeight: targetClass.midtermWeight,
      },
      hasAnyComponent,
      hasAnyMidterm,
      expectedAssessmentCount,
      attendance: myAttendance,
    });

    try {
      const mlRes = await fetch(`${ML_SERVICE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: [payloadStudent] }),
        signal: AbortSignal.timeout(5000),
      });

      if (!mlRes.ok) {
        console.warn(`[Student Risk Warning] ML HTTP ${mlRes.status} from ${ML_SERVICE_URL}/predict`);
        return res.send({
          available: false,
          source: 'unavailable',
          studentNotification: null,
        });
      }

      const mlData = (await mlRes.json()) as {
        threshold?: number;
        predictions?: MlPredictionItem[];
      };

      const pred = mlData.predictions?.[0];
      if (!pred?.studentNotification) {
        console.warn(
          '[Student Risk Warning] ML response thiếu studentNotification — kiểm tra đã restart ml-service/app.py bản mới chưa.'
        );
        return res.send({
          available: false,
          source: 'unavailable',
          studentNotification: null,
        });
      }

      // Chỉ trả trường an toàn cho học sinh (không trả teacherReasons / protectiveFactors / baseLogOdds)
      return res.send({
        available: true,
        source: 'XGBoost_TreeSHAP+AttendanceRule',
        threshold: mlData.threshold ?? 44.0,
        elapsedWeeks,
        failProbability: pred.failProbability,
        mlFailProbability: pred.mlFailProbability ?? pred.failProbability,
        attendanceRiskBonus: pred.attendanceRiskBonus ?? 0,
        attendanceRate: myAttendanceMetrics.attendanceRate,
        isAtRisk: pred.isAtRisk,
        riskLevel: pred.riskLevel,
        studentNotification: pred.studentNotification,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Student Risk Warning] Không gọi được ML service:', msg);
      return res.send({
        available: false,
        source: 'unavailable',
        studentNotification: null,
      });
    }
  }
);

export { router as teacherAnalyticsRouter };