import crypto from "crypto";
import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { UserService } from "../../service/user-service.js";
import { MailService } from "../../service/mail-service.js";

const router = express.Router();

const OTP_EXPIRES_MINUTES = 10;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;

const GENERIC_OTP_SENT_MESSAGE =
    "Nếu tài khoản tồn tại và có email liên kết, mã xác thực OTP 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực 10 phút).";

const hashOtp = (userId: string, otp: string): string =>
    crypto
        .createHmac("sha256", process.env.JWT_KEY!)
        .update(`${userId}:${otp}`)
        .digest("hex");

const safeCompareHex = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
};

// Bước 1: Yêu cầu gửi mã OTP 6 chữ số về email
router.post(
    "/api/users/forgot-password",
    [
        body("identifier")
            .trim()
            .notEmpty()
            .withMessage("Vui lòng nhập tên đăng nhập hoặc email của tài khoản")
    ],
    validateRequest,
    async (req: Request, res: Response) => {
        const identifier = String(req.body.identifier).trim();
        const user = await UserService.findUserByIdentifier(identifier);

        const targetEmail = UserService.normalizeEmail(
            user?.email || user?.teacher?.email || user?.student?.email || null
        );

        // Chống dò tài khoản (anti-enumeration)
        if (!user || !targetEmail) {
            res.status(200).send({
                message: GENERIC_OTP_SENT_MESSAGE,
                cooldownSeconds: 60
            });
            return;
        }

        const now = new Date();
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

        const [latestOtp, recentCount] = await Promise.all([
            prisma.passwordResetOtp.findFirst({
                where: { userId: user.userId },
                orderBy: { createdAt: "desc" }
            }),
            prisma.passwordResetOtp.count({
                where: {
                    userId: user.userId,
                    createdAt: { gte: oneHourAgo }
                }
            })
        ]);

        if (latestOtp) {
            const elapsedMs = now.getTime() - latestOtp.createdAt.getTime();
            if (elapsedMs < OTP_COOLDOWN_MS) {
                const remainingSec = Math.ceil((OTP_COOLDOWN_MS - elapsedMs) / 1000);
                res.status(429).send({
                    errors: [
                        {
                            message: `Vui lòng đợi ${remainingSec} giây trước khi yêu cầu gửi lại mã OTP.`
                        }
                    ]
                });
                return;
            }
        }

        if (recentCount >= OTP_MAX_PER_HOUR) {
            res.status(429).send({
                errors: [
                    {
                        message:
                            "Bạn đã yêu cầu gửi mã OTP quá nhiều lần trong 1 giờ qua. Vui lòng thử lại sau."
                    }
                ]
            });
            return;
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = hashOtp(user.userId, otp);
        const expiresAt = new Date(now.getTime() + OTP_EXPIRES_MINUTES * 60 * 1000);

        const createdOtp = await prisma.$transaction(async (tx) => {
            // Vô hiệu hóa các mã OTP cũ chưa sử dụng của tài khoản này
            await tx.passwordResetOtp.updateMany({
                where: {
                    userId: user.userId,
                    usedAt: null
                },
                data: {
                    usedAt: now
                }
            });

            return tx.passwordResetOtp.create({
                data: {
                    userId: user.userId,
                    email: targetEmail,
                    otpHash,
                    expiresAt
                }
            });
        });

        try {
            await MailService.sendPasswordResetOtp({
                to: targetEmail,
                username: user.username,
                otp,
                expiresMinutes: OTP_EXPIRES_MINUTES
            });
        } catch (err) {
            // Nếu gửi email thất bại, xóa bản ghi OTP vừa tạo để không chặn cooldown người dùng
            await prisma.passwordResetOtp.delete({ where: { id: createdOtp.id } }).catch(() => {});
            console.error("Failed to send OTP email:", err);
            throw new BadRequestError(
                "Không thể gửi email xác thực vào lúc này. Vui lòng thử lại sau hoặc liên hệ quản trị viên."
            );
        }

        res.status(200).send({
            message: GENERIC_OTP_SENT_MESSAGE,
            cooldownSeconds: 60
        });
    }
);

// Bước 2: Xác thực OTP và đặt mật khẩu mới (cũng hỗ trợ tài khoản Google tạo mật khẩu mới)
router.post(
    "/api/users/reset-password-otp",
    [
        body("identifier")
            .trim()
            .notEmpty()
            .withMessage("Thiếu tên đăng nhập hoặc email"),
        body("otp")
            .trim()
            .matches(/^\d{6}$/)
            .withMessage("Mã OTP phải gồm đúng 6 chữ số"),
        body("newPassword")
            .trim()
            .isLength({ min: 6 })
            .withMessage("Mật khẩu mới phải có ít nhất 6 ký tự")
    ],
    validateRequest,
    async (req: Request, res: Response) => {
        const identifier = String(req.body.identifier).trim();
        const otp = String(req.body.otp).trim();
        const newPassword = String(req.body.newPassword).trim();

        const user = await UserService.findUserByIdentifier(identifier);
        if (!user) {
            throw new BadRequestError("Mã OTP không hợp lệ hoặc đã hết hạn");
        }

        const now = new Date();
        const otpRecord = await prisma.passwordResetOtp.findFirst({
            where: {
                userId: user.userId,
                usedAt: null,
                expiresAt: { gt: now }
            },
            orderBy: { createdAt: "desc" }
        });

        if (!otpRecord) {
            throw new BadRequestError("Mã OTP không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.");
        }

        if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
            await prisma.passwordResetOtp.update({
                where: { id: otpRecord.id },
                data: { usedAt: now }
            });
            throw new BadRequestError(
                "Mã OTP đã bị vô hiệu hóa do nhập sai quá 5 lần. Vui lòng yêu cầu gửi mã mới."
            );
        }

        const expectedHash = hashOtp(user.userId, otp);
        const isMatch = safeCompareHex(expectedHash, otpRecord.otpHash);

        if (!isMatch) {
            const nextAttempts = otpRecord.attempts + 1;
            const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
            await prisma.passwordResetOtp.update({
                where: { id: otpRecord.id },
                data: {
                    attempts: nextAttempts,
                    ...(nextAttempts >= OTP_MAX_ATTEMPTS ? { usedAt: now } : {})
                }
            });

            if (remaining === 0) {
                throw new BadRequestError(
                    "Mã OTP đã bị vô hiệu hóa do nhập sai quá 5 lần. Vui lòng yêu cầu gửi mã mới."
                );
            }

            throw new BadRequestError(
                `Mã OTP không chính xác (còn ${remaining} lần thử).`
            );
        }

        const hashedPassword = await Password.toHash(newPassword);

        await prisma.$transaction([
            prisma.user.update({
                where: { userId: user.userId },
                data: { password: hashedPassword }
            }),
            prisma.passwordResetOtp.updateMany({
                where: {
                    userId: user.userId,
                    usedAt: null
                },
                data: { usedAt: now }
            })
        ]);

        res.status(200).send({
            message: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
        });
    }
);

export { router as forgotPasswordRouter };
