import crypto from "crypto";
import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { UserService, USERNAME_REGEX, USERNAME_ERROR_MSG } from "../../service/user-service.js";
import { GoogleOAuthService } from "../../service/google-oauth.js";

const router = express.Router();

const ADMIN_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN];

const safeCompareKey = (provided: string, expected: string): boolean => {
    const a = Buffer.from(provided, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
};

// Kiểm tra trạng thái khởi tạo ban đầu của hệ thống (công khai)
router.get("/api/users/setup-status", async (_req: Request, res: Response) => {
    const adminCount = await prisma.user.count({
        where: { role: { in: ADMIN_ROLES } }
    });

    res.status(200).send({
        requiresSetup: adminCount === 0,
        requiresSetupKey: Boolean(process.env.ADMIN_SETUP_KEY?.trim()),
        googleEnabled: GoogleOAuthService.isConfigured()
    });
});

// Khởi tạo duy nhất 1 tài khoản SUPER_ADMIN đầu tiên khi hệ thống chưa có quản trị viên nào
router.post("/api/users/signup", [
    body("username")
        .trim()
        .notEmpty()
        .withMessage("Tên đăng nhập không được để trống")
        .matches(USERNAME_REGEX)
        .withMessage(USERNAME_ERROR_MSG),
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
    const { username, password, email, setupKey } = req.body;

    // 1. Khóa hoàn toàn cổng đăng ký công khai nếu hệ thống đã có ít nhất 1 tài khoản quản trị
    const existingAdminCount = await prisma.user.count({
        where: { role: { in: ADMIN_ROLES } }
    });
    if (existingAdminCount > 0) {
        res.status(403).send({
            errors: [
                {
                    message:
                        "Hệ thống đã được khởi tạo Quản trị viên tối cao. Chức năng đăng ký công khai đã bị khóa."
                }
            ]
        });
        return;
    }

    // 2. Nếu server có đặt ADMIN_SETUP_KEY, bắt buộc xác thực bằng timingSafeEqual
    const expectedSetupKey = process.env.ADMIN_SETUP_KEY?.trim();
    if (expectedSetupKey) {
        const providedKey = typeof setupKey === "string" ? setupKey.trim() : "";
        if (!providedKey || !safeCompareKey(providedKey, expectedSetupKey)) {
            throw new BadRequestError("Mã khóa khởi tạo (ADMIN_SETUP_KEY) không chính xác");
        }
    }

    const cleanUsername = await UserService.assertUniqueUsername(username);
    const normalizedEmail = UserService.normalizeEmail(email);
    const cleanEmail = normalizedEmail ? await UserService.assertUniqueEmail(normalizedEmail) : null;

    const userId = await UserService.getOrGenerateUserId();
    const hashedPassword = await Password.toHash(password.trim());

    const newUser = await prisma.$transaction(async (tx) => {
        const countInTx = await tx.user.count({
            where: { role: { in: ADMIN_ROLES } }
        });
        if (countInTx > 0) {
            throw new BadRequestError(
                "Hệ thống đã được khởi tạo Quản trị viên tối cao. Chức năng đăng ký công khai đã bị khóa."
            );
        }

        return tx.user.create({
            data: {
                userId,
                username: cleanUsername,
                email: cleanEmail,
                password: hashedPassword,
                role: Role.SUPER_ADMIN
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
    });

    const userJwt = jwt.sign(
        {
            id: newUser.id,
            userId: newUser.userId,
            username: newUser.username,
            role: newUser.role
        },
        process.env.JWT_KEY!
    );

    req.session = {
        jwt: userJwt
    };

    res.status(201).send(newUser);
});

export { router as signupRouter };
