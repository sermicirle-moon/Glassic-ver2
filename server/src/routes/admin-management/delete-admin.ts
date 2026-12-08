import express from "express";
import type { Request, Response } from "express";
import { Role } from "@prisma/client";
import { NotFoundError, BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { requireSuperAdmin } from "../../middlewares/require-super-admin.js";

const router = express.Router();

router.delete("/api/users/admins/:userId", requireSuperAdmin, async (req: Request, res: Response) => {
    const targetUserId = req.params.userId?.trim();
    if (!targetUserId) {
        throw new BadRequestError("Thiếu mã tài khoản quản trị viên");
    }

    if (req.currentUser2?.userId === targetUserId) {
        throw new BadRequestError("Bạn không thể tự xóa tài khoản quản trị của chính mình");
    }

    const target = await prisma.user.findUnique({
        where: { userId: targetUserId },
        select: { userId: true, username: true, role: true }
    });

    if (!target || (target.role !== Role.ADMIN && target.role !== Role.SUPER_ADMIN)) {
        throw new NotFoundError();
    }

    if (target.role === Role.SUPER_ADMIN) {
        throw new BadRequestError("Không thể xóa tài khoản quản trị tối cao (SUPER_ADMIN)");
    }

    await prisma.user.delete({
        where: { userId: targetUserId }
    });

    res.status(200).send({
        message: `Đã xóa tài khoản quản trị viên ${target.username} (${target.userId}) thành công.`,
        userId: target.userId
    });
});

export { router as deleteAdminRouter };
