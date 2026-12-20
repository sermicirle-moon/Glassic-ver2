import express from "express";
import type { Request, Response } from "express";
import { EnrollmentStatus } from "@prisma/client";
import { NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

router.delete("/api/users/students/:studentId", requireAdmin, async (req: Request, res: Response) => {
    const studentId = req.params.studentId?.trim();
    if (!studentId) {
        throw new BadRequestError("Thiếu mã học sinh");
    }

    const existingStudent = await prisma.student.findUnique({
        where: { studentId },
        include: {
            enrollments: {
                where: { status: EnrollmentStatus.ACTIVE },
                include: {
                    class: {
                        select: {
                            classId: true,
                            className: true
                        }
                    }
                }
            },
            _count: {
                select: {
                    attendance: true,
                    grades: true,
                    invoices: true
                }
            }
        }
    });

    if (!existingStudent) {
        throw new NotFoundError();
    }

    // 1. Chặn xóa nếu học sinh đang theo học lớp ACTIVE
    if (existingStudent.enrollments.length > 0) {
        const classList = existingStudent.enrollments
            .map((e) => `${e.class.className} (${e.class.classId})`)
            .join(", ");
        throw new BadRequestError(
            `Không thể xóa học sinh vì đang theo học tại lớp: ${classList}. Vui lòng chuyển lớp hoặc chuyển trạng thái nghỉ học trước khi xóa.`
        );
    }

    // 2. Chặn xóa nếu học sinh đã có lịch sử điểm danh, điểm số hoặc hóa đơn học phí để bảo toàn dữ liệu
    if (
        existingStudent._count.attendance > 0 ||
        existingStudent._count.grades > 0 ||
        existingStudent._count.invoices > 0
    ) {
        throw new BadRequestError(
            `Không thể xóa học sinh vì đã có dữ liệu lịch sử (${existingStudent._count.attendance} lượt điểm danh, ${existingStudent._count.grades} bảng điểm, ${existingStudent._count.invoices} hóa đơn học phí). Hãy chuyển trạng thái nghỉ học thay vì xóa vĩnh viễn.`
        );
    }

    // 3. Xóa các bản ghi enrollment cũ (nếu có), Student và User trong cùng 1 transaction
    await prisma.$transaction([
        prisma.student_Class.deleteMany({
            where: { studentId }
        }),
        prisma.student.delete({
            where: { studentId }
        }),
        prisma.user.delete({
            where: { userId: existingStudent.userId }
        })
    ]);

    res.status(200).send({
        message: `Đã xóa hồ sơ và tài khoản học sinh ${existingStudent.studentName} (${studentId}) thành công.`,
        studentId
    });
});

export { router as deleteStudentRouter };
