import express from "express";
import type { Request, Response } from "express";
import { ClassStatus, EnrollmentStatus } from "@prisma/client";
import { NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

const classStatusMap: Record<ClassStatus, string> = {
    ACTIVE: "Hoạt động",
    COMPLETED: "Đã hoàn thành",
    ARCHIVED: "Tạm ngưng"
};

router.get("/api/users/teachers/:teacherId", requireAdmin, async (req: Request, res: Response) => {
    const teacherId = req.params.teacherId?.trim();
    if (!teacherId) {
        throw new BadRequestError("Thiếu mã giáo viên");
    }

    const teacher = await prisma.teacher.findUnique({
        where: { teacherId },
        include: {
            user: {
                select: {
                    username: true,
                    password: true,
                    googleId: true,
                    role: true,
                    createdAt: true
                }
            },
            homeroomClasses: {
                orderBy: [
                    { status: "asc" },
                    { createdAt: "desc" }
                ],
                include: {
                    _count: {
                        select: {
                            enrollments: {
                                where: { status: EnrollmentStatus.ACTIVE }
                            }
                        }
                    }
                }
            },
            _count: {
                select: {
                    posts: true
                }
            }
        }
    });

    if (!teacher) {
        throw new NotFoundError();
    }

    const classIds = teacher.homeroomClasses.map((c) => c.classId);
    const now = new Date();

    const upcomingSchedules = classIds.length > 0
        ? await prisma.schedule.findMany({
            where: {
                classId: { in: classIds },
                endTime: { gte: now }
            },
            include: {
                class: {
                    select: {
                        classId: true,
                        className: true,
                        grade: true
                    }
                }
            },
            orderBy: { startTime: "asc" },
            take: 15
        })
        : [];

    res.send({
        teacherId: teacher.teacherId,
        teacherName: teacher.teacherName,
        dateOfBirth: teacher.dateOfBirth,
        phoneNumber: teacher.phoneNumber,
        email: teacher.email,
        gender: teacher.gender,
        address: teacher.address,
        userId: teacher.userId,
        username: teacher.user?.username || "",
        hasPassword: Boolean(teacher.user?.password),
        googleLinked: Boolean(teacher.user?.googleId),
        role: teacher.user?.role || "TEACHER",
        createdAt: teacher.user?.createdAt || null,
        postCount: teacher._count.posts,
        homeroomClasses: teacher.homeroomClasses.map((c) => ({
            classId: c.classId,
            className: c.className,
            grade: c.grade,
            statusCode: c.status,
            status: classStatusMap[c.status] || c.status,
            maxStudents: c.maxStudents,
            activeStudents: c._count.enrollments,
            startDate: c.startDate,
            endDate: c.endDate
        })),
        upcomingSchedules: upcomingSchedules.map((s) => ({
            scheduleId: s.scheduleId,
            classId: s.classId,
            className: s.class.className,
            grade: s.class.grade,
            lessonTopic: s.lessonTopic,
            room: s.room,
            startTime: s.startTime.toISOString(),
            endTime: s.endTime.toISOString()
        }))
    });
});

export { router as getTeacherDetailRouter };
