import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { UserService } from "../../service/user-service.js";
import { requireAdmin } from "../../middlewares/require-admin.js";

const router = express.Router();

router.post("/api/users/createTeacher", [
    requireAdmin,
    body("username")
        .trim()
        .notEmpty()
        .withMessage("Tên đăng nhập không được để trống")
        .isLength({ min: 3, max: 30 })
        .withMessage("Tên đăng nhập phải có từ 3 đến 30 ký tự"),
    body("password")
        .trim()
        .notEmpty()
        .withMessage("Mật khẩu không được để trống")
        .isLength({ min: 6 })
        .withMessage("Mật khẩu phải có ít nhất 6 ký tự"),
    body("teacherId")
        .trim()
        .notEmpty()
        .withMessage("Mã giáo viên (teacherId) không được để trống"),
    body("teacherName")
        .trim()
        .notEmpty()
        .withMessage("Tên giáo viên không được để trống"),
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
    const {
        username,
        password,
        userId: customUserId,
        teacherId,
        teacherName,
        dateOfBirth,
        phoneNumber,
        email,
        gender,
        address
    } = req.body;

    const cleanTeacherId = teacherId.trim();
    const cleanEmail = email.trim().toLowerCase();

    const existingTeacher = await prisma.teacher.findUnique({
        where: { teacherId: cleanTeacherId }
    });
    if (existingTeacher) {
        throw new BadRequestError("Mã giáo viên (teacherId) đã tồn tại");
    }

    const existingEmail = await prisma.teacher.findFirst({
        where: {
            email: { equals: cleanEmail, mode: "insensitive" }
        }
    });
    if (existingEmail) {
        throw new BadRequestError("Email giáo viên đã được sử dụng");
    }

    const userId = await UserService.getOrGenerateUserId(customUserId);
    const hashedPassword = await Password.toHash(password);

    const newTeacherUser = await prisma.user.create({
        data: {
            userId,
            username: username.trim(),
            password: hashedPassword,
            role: "TEACHER",
            teacher: {
                create: {
                    teacherId: cleanTeacherId,
                    teacherName: teacherName.trim(),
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
            role: true,
            createdAt: true,
            teacher: true
        }
    });

    res.status(201).send(newTeacherUser);
});

export { router as createTeacherRouter };
