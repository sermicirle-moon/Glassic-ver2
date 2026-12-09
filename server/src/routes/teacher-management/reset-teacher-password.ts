import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { validateRequest, NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

router.put("/api/users/teachers/:teacherId/reset-password", [
    requireAdmin,
    body("newPassword")
        .trim()
        .notEmpty()
        .withMessage("Mật khẩu mới không được để trống")
        .isLength({ min: 6 })
        .withMessage("Mật khẩu mới phải có ít nhất 6 ký tự")
], validateRequest, async (req: Request, res: Response) => {
    const teacherId = req.params.teacherId?.trim();
    if (!teacherId) {
        throw new BadRequestError("Thiếu mã giáo viên");
    }

    const { newPassword } = req.body;

    const existingTeacher = await prisma.teacher.findUnique({
        where: { teacherId },
        select: {
            teacherId: true,
            teacherName: true,
            userId: true
        }
    });

    if (!existingTeacher) {
        throw new NotFoundError();
    }

    const hashedPassword = await Password.toHash(newPassword.trim());

    await prisma.user.update({
        where: { userId: existingTeacher.userId },
        data: { password: hashedPassword }
    });

    res.send({
        message: `Đã đặt lại mật khẩu thành công cho giáo viên ${existingTeacher.teacherName} (${existingTeacher.teacherId}).`
    });
});

export { router as resetTeacherPasswordRouter };
