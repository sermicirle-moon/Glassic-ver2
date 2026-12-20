import express from "express";
import type { Request, Response } from "express";
import { EnrollmentStatus } from "@prisma/client";
import { BadRequestError, NotFoundError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";
import { getParam } from "./helpers.js";

const router = express.Router();

// ADMIN: xóa lớp (chỉ khi lớp chưa có học sinh và dữ liệu lịch sử)
router.delete("/api/users/classes/:classId", requireAdmin, async (req: Request, res: Response) => {
    const classId = getParam(req, "classId");

    const existing = await prisma.class.findUnique({
        where: { classId },
        include: {
            enrollments: {
                select: { status: true }
            },
            _count: {
                select: {
                    schedules: true,
                    grades: true,
                    posts: true,
                    invoices: true
                }
            }
        }
    });
    if (!existing) {
        throw new NotFoundError();
    }

    const activeCount = existing.enrollments.filter((e) => e.status === EnrollmentStatus.ACTIVE).length;
    if (activeCount > 0) {
        throw new BadRequestError(
            `Lớp vẫn còn ${activeCount} học sinh đang theo học, hãy chuyển lớp hoặc hoàn thành trước khi xóa.`
        );
    }

    const hasHistory =
        existing.enrollments.length > 0 ||
        existing._count.schedules > 0 ||
        existing._count.grades > 0 ||
        existing._count.posts > 0 ||
        existing._count.invoices > 0;

    if (hasHistory) {
        throw new BadRequestError(
            "Lớp đã có dữ liệu lịch sử (học sinh đã chuyển/hoàn thành, lịch học, điểm số, bài đăng hoặc hóa đơn học phí) nên không thể xóa vĩnh viễn để bảo toàn lịch sử. Hãy chuyển trạng thái lớp sang 'Tạm ngưng' hoặc 'Đã hoàn thành'."
        );
    }

    await prisma.class.delete({ where: { classId } });
    res.send({});
});

export { router as deleteClassRouter };
