import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { UserService } from "../../service/user-service.js";
import { OtpService } from "../../service/otp-service.js";

const router = express.Router();

const GENERIC_OTP_SENT_MESSAGE =
    "Nếu tài khoản tồn tại và có email liên kết, mã xác thực OTP 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực 10 phút).";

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

        const result = await OtpService.issuePasswordResetOtp({
            userId: user.userId,
            username: user.username,
            email: targetEmail
        });

        if (!result.ok) {
            res.status(result.status).send({
                errors: [{ message: result.message }]
            });
            return;
        }

        res.status(200).send({
            message: GENERIC_OTP_SENT_MESSAGE,
            cooldownSeconds: result.cooldownSeconds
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

        await OtpService.verifyAndResetPassword({
            userId: user.userId,
            otp,
            newPassword
        });

        res.status(200).send({
            message: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
        });
    }
);

export { router as forgotPasswordRouter };
