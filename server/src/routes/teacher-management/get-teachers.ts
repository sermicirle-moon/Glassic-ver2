import express from "express";
import type { Request, Response } from "express";
import { ClassStatus, EnrollmentStatus } from "@prisma/client";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

const classStatusMap: Record<ClassStatus, string> = {
    ACTIVE: "Hoạt động",
    COMPLETED: "Đã hoàn thành",
    ARCHIVED: "Tạm ngưng"
};

router.get("/api/users/teachers", requireAdmin, async (_req: Request, res: Response) => {
    const teachers = await prisma.teacher.findMany({
        orderBy: { teacherId: "asc" },
        include: {
            user: {
                select: {
                    username: true,
                    createdAt: true
                }
            },
            homeroomClasses: {
                orderBy: { createdAt: "desc" },
                select: {
                    classId: true,
                    className: true,
                    grade: true,
                    status: true,
                    maxStudents: true,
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

    const formatted = teachers.map((t) => {
        const classes = t.homeroomClasses.map((c) => ({
            classId: c.classId,
            className: c.className,
            grade: c.grade,
            statusCode: c.status,
            status: classStatusMap[c.status] || c.status,
            maxStudents: c.maxStudents,
            activeStudents: c._count.enrollments
        }));

        const activeClasses = classes.filter((c) => c.statusCode === ClassStatus.ACTIVE);

        return {
            teacherId: t.teacherId,
            teacherName: t.teacherName,
            dateOfBirth: t.dateOfBirth,
            phoneNumber: t.phoneNumber,
            email: t.email,
            gender: t.gender,
            address: t.address,
            userId: t.userId,
            username: t.user?.username || "",
            createdAt: t.user?.createdAt || null,
            homeroomClasses: classes,
            activeClassCount: activeClasses.length,
            postCount: t._count.posts
        };
    });

    res.send(formatted);
});

export { router as getTeachersRouter };
