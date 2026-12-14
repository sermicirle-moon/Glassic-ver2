import express from "express";
import type { Request, Response } from "express";
import { body } from "express-validator";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { UserService, USERNAME_REGEX, USERNAME_ERROR_MSG } from "../../service/user-service.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

// ADMIN: tạo hồ sơ và cấp tài khoản đăng nhập cho học sinh mới
router.post("/api/users/createStudent", [
    requireAdmin,
    body('username')
        .trim()
        .notEmpty()
        .withMessage('Tên đăng nhập không được để trống')
        .matches(USERNAME_REGEX)
        .withMessage(USERNAME_ERROR_MSG),
    body('authMode')
        .optional()
        .isIn(['PASSWORD', 'GOOGLE'])
        .withMessage('Chế độ xác thực phải là PASSWORD hoặc GOOGLE'),
    body('password')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ min: 6 })
        .withMessage('Mật khẩu phải có ít nhất 6 ký tự'),
    body('studentId')
        .trim()
        .notEmpty()
        .withMessage('Mã học sinh (studentId) không được để trống'),
    body('studentName')
        .trim()
        .notEmpty()
        .withMessage('Tên học sinh không được để trống'),
    body('email')
        .trim()
        .isEmail()
        .withMessage('Email học sinh không hợp lệ'),
    body('phoneNumber')
        .trim()
        .notEmpty()
        .withMessage('Số điện thoại không được để trống'),
    body('dateOfBirth')
        .trim()
        .notEmpty()
        .withMessage('Ngày sinh không được để trống'),
    body('gender')
        .trim()
        .notEmpty()
        .withMessage('Giới tính không được để trống'),
    body('address')
        .trim()
        .notEmpty()
        .withMessage('Địa chỉ không được để trống')
], validateRequest, async (req: Request, res: Response) => {
    const {
        username,
        password,
        userId: customUserId,
        studentId,
        studentName,
        dateOfBirth,
        phoneNumber,
        email,
        gender,
        address
    } = req.body;

    const authMode: "PASSWORD" | "GOOGLE" = req.body.authMode === "GOOGLE" ? "GOOGLE" : "PASSWORD";

    if (authMode === "PASSWORD" && (!password || String(password).trim().length < 6)) {
        throw new BadRequestError("Mật khẩu khởi tạo phải có ít nhất 6 ký tự");
    }

    const cleanStudentId = studentId.trim();
    const existingStudent = await prisma.student.findUnique({
        where: { studentId: cleanStudentId }
    });
    if (existingStudent) {
        throw new BadRequestError("Mã học sinh (studentId) đã tồn tại");
    }

    const cleanUsername = await UserService.assertUniqueUsername(username);
    const cleanEmail = await UserService.assertUniqueEmail(email);

    const userId = await UserService.getOrGenerateUserId(customUserId);
    const hashedPassword =
        authMode === "PASSWORD" ? await Password.toHash(String(password).trim()) : null;

    const newStudentUser = await prisma.user.create({
        data: {
            userId,
            username: cleanUsername,
            email: cleanEmail,
            password: hashedPassword,
            role: "STUDENT",
            student: {
                create: {
                    studentId: cleanStudentId,
                    studentName: studentName.trim(),
                    dateOfBirth: dateOfBirth.trim(),
                    phoneNumber: phoneNumber.trim(),
                    email: cleanEmail,
                    gender: gender.trim(),
                    address: address.trim()
                }
            }
        },
        select: {
            id: true,
            userId: true,
            username: true,
            email: true,
            role: true,
            createdAt: true,
            student: true
        }
    });

    res.status(201).send({
        ...newStudentUser,
        authMode,
        hasPassword: Boolean(hashedPassword)
    });
});

export { router as createStudentRouter };
