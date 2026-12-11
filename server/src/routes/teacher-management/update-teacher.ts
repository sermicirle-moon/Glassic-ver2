import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { validateRequest, NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { UserService } from "../../service/user-service.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

router.put("/api/users/teachers/:teacherId", [
    requireAdmin,
    body("teacherName")
        .trim()
        .notEmpty()
        .withMessage("Họ và tên giáo viên không được để trống"),
    body("email")
        .trim()
        .isEmail()
        .withMessage("Email giáo viên không hợp lệ"),
    body("phoneNumber")
        .trim()
        .notEmpty()
        .withMessage("Số điện thoại không được để trống"),
    body("dateOfBirth")
        .trim()
        .notEmpty()
        .withMessage("Ngày sinh không được để trống"),
    body("gender")
        .trim()
        .notEmpty()
        .withMessage("Giới tính không được để trống"),
    body("address")
        .trim()
        .notEmpty()
        .withMessage("Địa chỉ không được để trống")
], validateRequest, async (req: Request, res: Response) => {
    const teacherId = req.params.teacherId?.trim();
    if (!teacherId) {
        throw new BadRequestError("Thiếu mã giáo viên");
    }

    const { teacherName, email, phoneNumber, gender, dateOfBirth, address } = req.body;

    const existingTeacher = await prisma.teacher.findUnique({
        where: { teacherId },
        include: {
            user: {
                select: {
                    email: true
                }
            }
        }
    });

    if (!existingTeacher) {
        throw new NotFoundError();
    }

    const cleanEmail = await UserService.assertUniqueEmail(email, existingTeacher.userId);
    const previousEmail = UserService.normalizeEmail(existingTeacher.user?.email || existingTeacher.email);
    const emailChanged = previousEmail !== cleanEmail;

    // Đồng bộ email giữa Teacher và User; nếu đổi sang email mới thì gỡ liên kết googleId cũ để bảo mật
    const [, updatedTeacher] = await prisma.$transaction([
        prisma.user.update({
            where: { userId: existingTeacher.userId },
            data: {
                email: cleanEmail,
                ...(emailChanged ? { googleId: null } : {})
            }
        }),
        prisma.teacher.update({
            where: { teacherId },
            data: {
                teacherName: teacherName.trim(),
                email: cleanEmail,
                phoneNumber: phoneNumber.trim(),
                gender: gender.trim(),
                dateOfBirth: dateOfBirth.trim(),
                address: address.trim()
            },
            include: {
                user: {
                    select: {
                        username: true
                    }
                }
            }
        })
    ]);

    res.send({
        ...updatedTeacher,
        username: updatedTeacher.user?.username || ""
    });
});

export { router as updateTeacherRouter };
