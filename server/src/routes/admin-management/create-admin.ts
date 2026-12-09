import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { Role } from "@prisma/client";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { UserService } from "../../service/user-service.js";
import { requireSuperAdmin } from "../../middlewares/require-super-admin.js";

const router = express.Router();

// Chỉ SUPER_ADMIN được tạo thêm tài khoản quản trị viên; luôn ép cứng role = ADMIN
router.post("/api/users/admins", [
    requireSuperAdmin,
    body("username")
        .trim()
        .notEmpty()
        .withMessage("Tên tài khoản không được để trống")
        .isLength({ min: 3, max: 30 })
        .withMessage("Tên tài khoản phải có từ 3 đến 30 ký tự"),
    body("password")
        .trim()
        .notEmpty()
        .withMessage("Mật khẩu không được để trống")
        .isLength({ min: 6 })
        .withMessage("Mật khẩu phải có ít nhất 6 ký tự"),
    body("email")
        .optional({ values: "falsy" })
        .trim()
        .isEmail()
        .withMessage("Email không hợp lệ")
], validateRequest, async (req: Request, res: Response) => {
    const { username, password, email } = req.body;
    const cleanEmail = typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;

    if (cleanEmail) {
        const existingEmail = await prisma.user.findUnique({
            where: { email: cleanEmail }
        });
        if (existingEmail) {
            throw new BadRequestError("Email này đã được sử dụng bởi một tài khoản khác");
        }
    }

    const userId = await UserService.getOrGenerateUserId();
    const hashedPassword = await Password.toHash(password.trim());

    const createdAdmin = await prisma.user.create({
        data: {
            userId,
            username: username.trim(),
            email: cleanEmail,
            password: hashedPassword,
            role: Role.ADMIN // Ép cứng role = ADMIN để chống leo thang đặc quyền
        },
        select: {
            id: true,
            userId: true,
            username: true,
            email: true,
            role: true,
            createdAt: true
        }
    });

    res.status(201).send(createdAdmin);
});

export { router as createAdminRouter };
