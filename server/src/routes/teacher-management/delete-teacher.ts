import express from "express";
import type { Request, Response } from "express";
import { ClassStatus } from "@prisma/client";
import { NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

router.delete("/api/users/teachers/:teacherId", requireAdmin, async (req: Request, res: Response) => {
    const teacherId = req.params.teacherId?.trim();
    if (!teacherId) {
        throw new BadRequestError("Thiếu mã giáo viên");
    }

    const existingTeacher = await prisma.teacher.findUnique({
        where: { teacherId },
        include: {
            homeroomClasses: {
                select: {
                    classId: true,
                    className: true,
                    status: true
                }
            },
            _count: {
                select: {
                    posts: true
                }
            }
        }
    });

    if (!existingTeacher) {
        throw new NotFoundError();
    }

    // 1. Chặn xóa nếu giáo viên đang chủ nhiệm lớp đang hoạt động (ACTIVE)
    const activeClasses = existingTeacher.homeroomClasses.filter(
        (c) => c.status === ClassStatus.ACTIVE
    );
    if (activeClasses.length > 0) {
        const classList = activeClasses.map((c) => `${c.className} (${c.classId})`).join(", ");
        throw new BadRequestError(
            `Không thể xóa giáo viên vì đang chủ nhiệm ${activeClasses.length} lớp đang hoạt động: ${classList}. Vui lòng chuyển giáo viên chủ nhiệm khác trước khi xóa.`
        );
    }

    // 2. Chặn xóa nếu giáo viên đã có bài đăng trong lớp học (bảo toàn lịch sử tài liệu/thông báo)
    if (existingTeacher._count.posts > 0) {
        throw new BadRequestError(
            `Không thể xóa giáo viên vì đã có ${existingTeacher._count.posts} bài đăng/thông báo trong các lớp học. Cần xóa các bài đăng này trước để bảo toàn tính toàn vẹn dữ liệu.`
        );
    }

    // 3. Gỡ liên kết ở các lớp đã hoàn thành/tạm ngưng (nếu có), sau đó xóa Teacher và tài khoản User trong 1 transaction
    await prisma.$transaction([
        prisma.class.updateMany({
            where: { homeroomTeacherId: teacherId },
            data: { homeroomTeacherId: null }
        }),
        prisma.teacher.delete({
            where: { teacherId }
        }),
        prisma.user.delete({
            where: { userId: existingTeacher.userId }
        })
    ]);

    res.status(200).send({
        message: `Đã xóa hồ sơ và tài khoản giáo viên ${existingTeacher.teacherName} (${teacherId}) thành công.`,
        teacherId
    });
});

export { router as deleteTeacherRouter };
