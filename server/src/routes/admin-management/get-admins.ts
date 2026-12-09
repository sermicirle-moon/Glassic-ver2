import express from "express";
import type { Request, Response } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../../service/prisma.js";
import { requireSuperAdmin } from "../../middlewares/require-super-admin.js";

const router = express.Router();

router.get("/api/users/admins", requireSuperAdmin, async (_req: Request, res: Response) => {
    const admins = await prisma.user.findMany({
        where: {
            role: { in: [Role.SUPER_ADMIN, Role.ADMIN] }
        },
        select: {
            id: true,
            userId: true,
            username: true,
            email: true,
            role: true,
            createdAt: true
        },
        orderBy: [
            { role: "asc" },
            { createdAt: "desc" }
        ]
    });

    res.send(admins);
});

export { router as getAdminsRouter };
