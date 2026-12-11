import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { Role } from "@prisma/client";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { UserService, USERNAME_REGEX, USERNAME_ERROR_MSG } from "../../service/user-service.js";
import { requireSuperAdmin } from "../../middlewares/require-super-admin.js";

const router = express.Router();

// Chỉ SUPER_ADMIN được tạo thêm tài khoản quản trị viên; luôn ép cứng role = ADMIN
router.post("/api/users/admins", [
    requireSuperAdmin,
    body("username")
        .trim()
        .notEmpty()
        .withMessage("Tên đăng nhập không được để trống")
        .matches(USERNAME_REGEX)
        .withMessage(USERNAME_ERROR_MSG),
    body("authMode")
        .optional()
        .isIn(["PASSWORD", "GOOGLE"])
        .withMessage("Chế độ xác thực phải là PASSWORD hoặc GOOGLE"),
    body("password")
        .optional({ values: "falsy" })
        .trim()
        .isLength({ min: 6 })
        .withMessage("Mật khẩu phải có ít nhất 6 ký tự"),
    body("email")
        .optional({ values: "falsy" })
        .trim()
        .isEmail()
        .withMessage("Email không hợp lệ")
], validateRequest, async (req: Request, res: Response) => {
    const { username, password, email } = req.body;
    const authMode: "PASSWORD" | "GOOGLE" = req.body.authMode === "GOOGLE" ? "GOOGLE" : "PASSWORD";

    const cleanUsername = await UserService.assertUniqueUsername(username);
    const normalizedEmail = UserService.normalizeEmail(email);

    if (authMode === "GOOGLE" && !normalizedEmail) {
        throw new BadRequestError("Vui lòng nhập Email Google cho tài khoản chỉ đăng nhập bằng Google");
    }

    if (authMode === "PASSWORD" && (!password || String(password).trim().length < 6)) {
        throw new BadRequestError("Mật khẩu phải có ít nhất 6 ký tự");
    }

    const cleanEmail = normalizedEmail ? await UserService.assertUniqueEmail(normalizedEmail) : null;
    const userId = await UserService.getOrGenerateUserId();
    const hashedPassword =
        authMode === "PASSWORD" ? await Password.toHash(String(password).trim()) : null;

    const createdAdmin = await prisma.user.create({
        data: {
            userId,
            username: cleanUsername,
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

    res.status(201).send({
        ...createdAdmin,
        authMode,
        hasPassword: Boolean(hashedPassword),
        googleLinked: false
    });
});

export { router as createAdminRouter };
