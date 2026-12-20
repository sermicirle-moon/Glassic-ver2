import express from "express";
import type { Request, Response } from "express";
import { ClassStatus, EnrollmentStatus, AttendanceState } from "@prisma/client";
import { NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

const enrollmentStatusMap: Record<EnrollmentStatus, string> = {
    ACTIVE: "Đang học",
    TRANSFERRED: "Đã chuyển lớp",
    COMPLETED: "Hoàn thành khóa",
    DROPPED: "Nghỉ học"
};

const classStatusMap: Record<ClassStatus, string> = {
    ACTIVE: "Hoạt động",
    COMPLETED: "Đã hoàn thành",
    ARCHIVED: "Tạm ngưng"
};

const attendanceStateMap: Record<AttendanceState, string> = {
    PRESENT: "Có mặt",
    ABSENT: "Vắng mặt",
    EXCUSED: "Có phép"
};

router.get("/api/users/students/:studentId", requireAdmin, async (req: Request, res: Response) => {
    const studentId = req.params.studentId?.trim();
    if (!studentId) {
        throw new BadRequestError("Thiếu mã học sinh");
    }

    const student = await prisma.student.findUnique({
        where: { studentId },
        include: {
            user: {
                select: {
                    username: true,
                    email: true,
                    password: true,
                    googleId: true,
                    role: true,
                    createdAt: true
                }
            },
            enrollments: {
                orderBy: { joinDate: "desc" },
                include: {
                    class: {
                        include: {
                            homeroomTeacher: {
                                select: {
                                    teacherId: true,
                                    teacherName: true
                                }
                            }
                        }
                    }
                }
            },
            grades: {
                orderBy: { updatedAt: "desc" },
                include: {
                    class: {
                        select: {
                            classId: true,
                            className: true,
                            grade: true
                        }
                    }
                }
            },
            attendance: {
                orderBy: { recordedAt: "desc" },
                take: 20,
                include: {
                    schedule: {
                        include: {
                            class: {
                                select: {
                                    classId: true,
                                    className: true
                                }
                            }
                        }
                    }
                }
            },
            _count: {
                select: {
                    attendance: true,
                    grades: true
                }
            }
        }
    });

    if (!student) {
        throw new NotFoundError();
    }

    res.send({
        studentId: student.studentId,
        studentName: student.studentName,
        dateOfBirth: student.dateOfBirth,
        phoneNumber: student.phoneNumber,
        email: student.email,
        gender: student.gender,
        address: student.address,
        userId: student.userId,
        username: student.user?.username || "",
        hasPassword: Boolean(student.user?.password),
        googleLinked: Boolean(student.user?.googleId),
        role: student.user?.role || "STUDENT",
        createdAt: student.user?.createdAt || null,
        attendanceCount: student._count.attendance,
        gradeCount: student._count.grades,
        enrollments: student.enrollments.map((e) => ({
            id: e.id,
            classId: e.classId,
            className: e.class.className,
            grade: e.class.grade,
            classStatusCode: e.class.status,
            classStatus: classStatusMap[e.class.status] || e.class.status,
            homeroomTeacher: e.class.homeroomTeacher,
            joinDate: e.joinDate,
            statusCode: e.status,
            status: enrollmentStatusMap[e.status] || e.status
        })),
        grades: student.grades.map((g) => ({
            id: g.id,
            classId: g.classId,
            className: g.class.className,
            grade: g.class.grade,
            midtermScore: g.midtermScore,
            finalScore: g.finalScore,
            averageScore: g.averageScore,
            comment: g.comment,
            updatedAt: g.updatedAt
        })),
        recentAttendance: student.attendance.map((rec) => ({
            id: rec.id,
            scheduleId: rec.scheduleId,
            statusCode: rec.status,
            status: attendanceStateMap[rec.status] || rec.status,
            notes: rec.notes,
            recordedAt: rec.recordedAt,
            classId: rec.schedule.class.classId,
            className: rec.schedule.class.className,
            startTime: rec.schedule.startTime,
            endTime: rec.schedule.endTime,
            lessonTopic: rec.schedule.lessonTopic
        }))
    });
});

export { router as getStudentDetailRouter };
