import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import { Role } from "@prisma/client";
import { validateRequest, NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { Password } from "../../service/password.js";
import { requireSuperAdmin } from "../../middlewares/require-super-admin.js";

const router = express.Router();

router.put("/api/users/admins/:userId/reset-password", [
    requireSuperAdmin,
    body("newPassword")
        .trim()
        .notEmpty()
        .withMessage("Mật khẩu mới không được để trống")
        .isLength({ min: 6 })
        .withMessage("Mật khẩu mới phải có ít nhất 6 ký tự")
], validateRequest, async (req: Request, res: Response) => {
    const targetUserId = req.params.userId?.trim();
    if (!targetUserId) {
        throw new BadRequestError("Thiếu mã tài khoản quản trị viên");
    }

    const target = await prisma.user.findUnique({
        where: { userId: targetUserId },
        select: { userId: true, username: true, role: true }
    });

    if (!target || (target.role !== Role.ADMIN && target.role !== Role.SUPER_ADMIN)) {
        throw new NotFoundError();
    }

    if (target.role === Role.SUPER_ADMIN) {
        throw new BadRequestError("Không thể đặt lại mật khẩu của tài khoản SUPER_ADMIN qua chức năng này");
    }

    const hashedPassword = await Password.toHash(req.body.newPassword.trim());

    await prisma.user.update({
        where: { userId: targetUserId },
        data: { password: hashedPassword }
    });

    res.send({
        message: `Đã đặt lại mật khẩu thành công cho quản trị viên ${target.username} (${target.userId}).`
    });
});

export { router as resetAdminPasswordRouter };
