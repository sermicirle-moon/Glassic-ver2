import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { validateRequest, NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { UserService } from "../../service/user-service.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

router.put("/api/users/students/:studentId", [
    requireAdmin,
    body("studentName")
        .trim()
        .notEmpty()
        .withMessage("Họ và tên học sinh không được để trống"),
    body("email")
        .trim()
        .isEmail()
        .withMessage("Email học sinh không hợp lệ"),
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
    const studentId = req.params.studentId?.trim();
    if (!studentId) {
        throw new BadRequestError("Thiếu mã học sinh");
    }

    const { studentName, email, phoneNumber, gender, dateOfBirth, address } = req.body;

    const existingStudent = await prisma.student.findUnique({
        where: { studentId },
        include: {
            user: {
                select: {
                    email: true
                }
            }
        }
    });

    if (!existingStudent) {
        throw new NotFoundError();
    }

    const cleanEmail = await UserService.assertUniqueEmail(email, existingStudent.userId);
    const previousEmail = UserService.normalizeEmail(existingStudent.user?.email || existingStudent.email);
    const emailChanged = previousEmail !== cleanEmail;

    // Đồng bộ email giữa Student và User; nếu đổi sang email mới thì gỡ googleId cũ để bảo mật
    const [, updatedStudent] = await prisma.$transaction([
        prisma.user.update({
            where: { userId: existingStudent.userId },
            data: {
                email: cleanEmail,
                ...(emailChanged ? { googleId: null } : {})
            }
        }),
        prisma.student.update({
            where: { studentId },
            data: {
                studentName: studentName.trim(),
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
        ...updatedStudent,
        username: updatedStudent.user?.username || ""
    });
});

export { router as updateStudentRouter };
