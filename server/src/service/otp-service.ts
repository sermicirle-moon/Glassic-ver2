import crypto from "crypto";
import { BadRequestError } from "@xen-tickets/common";
import { prisma } from "./prisma.js";
import { Password } from "./password.js";
import { MailService } from "./mail-service.js";
import { UserService } from "./user-service.js";

export const OTP_EXPIRES_MINUTES = 10;
export const OTP_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_PER_HOUR = 5;
export const OTP_MAX_ATTEMPTS = 5;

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

export type IssueOtpResult =
    | { ok: true; cooldownSeconds: number }
    | { ok: false; status: 429; message: string };

export class OtpService {
    /**
     * Sinh và gửi mã OTP 6 chữ số tới email của tài khoản (áp dụng cooldown 60s + tối đa 5 mã/giờ)
     */
    static async issuePasswordResetOtp(params: {
        userId: string;
        username: string;
        email: string;
    }): Promise<IssueOtpResult> {
        const targetEmail = UserService.normalizeEmail(params.email);
        if (!targetEmail) {
            throw new BadRequestError("Tài khoản này chưa có địa chỉ email hợp lệ để nhận mã OTP");
        }

        const now = new Date();
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

        const [latestOtp, recentCount] = await Promise.all([
            prisma.passwordResetOtp.findFirst({
                where: { userId: params.userId },
                orderBy: { createdAt: "desc" }
            }),
            prisma.passwordResetOtp.count({
                where: {
                    userId: params.userId,
                    createdAt: { gte: oneHourAgo }
                }
            })
        ]);

        if (latestOtp) {
            const elapsedMs = now.getTime() - latestOtp.createdAt.getTime();
            if (elapsedMs < OTP_COOLDOWN_MS) {
                const remainingSec = Math.ceil((OTP_COOLDOWN_MS - elapsedMs) / 1000);
                return {
                    ok: false,
                    status: 429,
                    message: `Vui lòng đợi ${remainingSec} giây trước khi yêu cầu gửi lại mã OTP.`
                };
            }
        }

        if (recentCount >= OTP_MAX_PER_HOUR) {
            return {
                ok: false,
                status: 429,
                message:
                    "Tài khoản này đã được yêu cầu gửi mã OTP quá nhiều lần trong 1 giờ qua. Vui lòng thử lại sau."
            };
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = hashOtp(params.userId, otp);
        const expiresAt = new Date(now.getTime() + OTP_EXPIRES_MINUTES * 60 * 1000);

        const createdOtp = await prisma.$transaction(async (tx) => {
            await tx.passwordResetOtp.updateMany({
                where: {
                    userId: params.userId,
                    usedAt: null
                },
                data: {
                    usedAt: now
                }
            });

            return tx.passwordResetOtp.create({
                data: {
                    userId: params.userId,
                    email: targetEmail,
                    otpHash,
                    expiresAt
                }
            });
        });

        try {
            await MailService.sendPasswordResetOtp({
                to: targetEmail,
                username: params.username,
                otp,
                expiresMinutes: OTP_EXPIRES_MINUTES
            });
        } catch (err) {
            await prisma.passwordResetOtp.delete({ where: { id: createdOtp.id } }).catch(() => {});
            console.error("Failed to send OTP email:", err);
            throw new BadRequestError(
                "Không thể gửi email xác thực vào lúc này. Vui lòng thử lại sau hoặc kiểm tra cấu hình dịch vụ email."
            );
        }

        return { ok: true, cooldownSeconds: 60 };
    }

    /**
     * Xác thực mã OTP và cập nhật mật khẩu mới cho tài khoản
     */
    static async verifyAndResetPassword(params: {
        userId: string;
        otp: string;
        newPassword: string;
    }): Promise<void> {
        const now = new Date();
        const otpRecord = await prisma.passwordResetOtp.findFirst({
            where: {
                userId: params.userId,
                usedAt: null,
                expiresAt: { gt: now }
            },
            orderBy: { createdAt: "desc" }
        });

        if (!otpRecord) {
            throw new BadRequestError(
                "Mã OTP không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã mới."
            );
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

        const expectedHash = hashOtp(params.userId, params.otp);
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

            throw new BadRequestError(`Mã OTP không chính xác (còn ${remaining} lần thử).`);
        }

        const hashedPassword = await Password.toHash(params.newPassword);

        await prisma.$transaction([
            prisma.user.update({
                where: { userId: params.userId },
                data: { password: hashedPassword }
            }),
            prisma.passwordResetOtp.updateMany({
                where: {
                    userId: params.userId,
                    usedAt: null
                },
                data: { usedAt: now }
            })
        ]);
    }
}
