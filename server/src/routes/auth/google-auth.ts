import crypto from "crypto";
import express from "express";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { BadRequestError } from "@xen-tickets/common";
import { prisma } from "../../service/prisma.js";
import { GoogleOAuthService } from "../../service/google-oauth.js";
import { UserService } from "../../service/user-service.js";

const router = express.Router();

const ADMIN_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN];
const OAUTH_TTL_MS = 10 * 60 * 1000;

interface OAuthSessionState {
    flow: "signin" | "setup";
    state: string;
    codeVerifier: string;
    preferredUsername?: string | undefined;
    expiresAt: number;
}

const safeCompare = (provided: string, expected: string): boolean => {
    const a = Buffer.from(provided, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
};

// Trả về trạng thái cấu hình xác thực công khai (không lộ bất kỳ secret nào)
router.get("/api/users/auth/config", (_req: Request, res: Response) => {
    res.status(200).send({
        googleEnabled: GoogleOAuthService.isConfigured()
    });
});

// Bắt đầu luồng Đăng nhập bằng Google (Pre-provisioned Email Matching)
router.get("/api/users/auth/google", (req: Request, res: Response) => {
    if (!GoogleOAuthService.isConfigured()) {
        res.redirect("/auth/signin?error=google_not_configured");
        return;
    }

    const { state, codeVerifier, codeChallenge } = GoogleOAuthService.createStateAndPkce();
    const redirectUri = GoogleOAuthService.buildRedirectUri(req);

    const oauthState: OAuthSessionState = {
        flow: "signin",
        state,
        codeVerifier,
        expiresAt: Date.now() + OAUTH_TTL_MS
    };

    req.session = {
        ...(req.session || {}),
        oauth: oauthState
    };

    const authUrl = GoogleOAuthService.buildAuthUrl({
        state,
        codeChallenge,
        redirectUri
    });

    res.redirect(authUrl);
});

// Khởi tạo luồng Đăng ký Super Admin lần đầu bằng Google (xác thực setupKey qua POST để không lộ lên URL)
router.post("/api/users/auth/google/setup-init", async (req: Request, res: Response) => {
    if (!GoogleOAuthService.isConfigured()) {
        throw new BadRequestError("Đăng nhập bằng Google chưa được cấu hình trên máy chủ");
    }

    const adminCount = await prisma.user.count({
        where: { role: { in: ADMIN_ROLES } }
    });
    if (adminCount > 0) {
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

    const expectedSetupKey = process.env.ADMIN_SETUP_KEY?.trim();
    if (expectedSetupKey) {
        const providedKey = typeof req.body?.setupKey === "string" ? req.body.setupKey.trim() : "";
        if (!providedKey || !safeCompare(providedKey, expectedSetupKey)) {
            throw new BadRequestError("Mã khóa khởi tạo (ADMIN_SETUP_KEY) không chính xác");
        }
    }

    let preferredUsername: string | undefined;
    if (typeof req.body?.username === "string" && req.body.username.trim()) {
        preferredUsername = await UserService.assertUniqueUsername(req.body.username.trim());
    }

    const { state, codeVerifier, codeChallenge } = GoogleOAuthService.createStateAndPkce();
    const redirectUri = GoogleOAuthService.buildRedirectUri(req);

    const oauthState: OAuthSessionState = {
        flow: "setup",
        state,
        codeVerifier,
        preferredUsername,
        expiresAt: Date.now() + OAUTH_TTL_MS
    };

    req.session = {
        ...(req.session || {}),
        oauth: oauthState
    };

    const authUrl = GoogleOAuthService.buildAuthUrl({
        state,
        codeChallenge,
        redirectUri
    });

    res.status(200).send({ authUrl });
});

// Callback sau khi người dùng xác thực tại Google
router.get("/api/users/auth/google/callback", async (req: Request, res: Response) => {
    const oauthState = (req.session as Record<string, unknown> | null | undefined)?.oauth as
        | OAuthSessionState
        | undefined;

    const targetPage = oauthState?.flow === "setup" ? "/auth/signup" : "/auth/signin";

    // Xóa state OAuth ngay lập tức để chống replay attack
    if (req.session) {
        delete (req.session as Record<string, unknown>).oauth;
    }

    if (req.query.error) {
        res.redirect(`${targetPage}?error=google_cancelled`);
        return;
    }

    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";

    if (
        !oauthState ||
        !code ||
        !state ||
        Date.now() > oauthState.expiresAt ||
        !GoogleOAuthService.safeCompare(state, oauthState.state)
    ) {
        res.redirect(`${targetPage}?error=google_invalid_state`);
        return;
    }

    let profile;
    try {
        const redirectUri = GoogleOAuthService.buildRedirectUri(req);
        profile = await GoogleOAuthService.exchangeCodeForProfile({
            code,
            codeVerifier: oauthState.codeVerifier,
            redirectUri
        });
    } catch (err) {
        console.error("Google OAuth callback error:", err);
        res.redirect(`${targetPage}?error=google_auth_failed`);
        return;
    }

    if (!profile.emailVerified) {
        res.redirect(`${targetPage}?error=google_email_unverified`);
        return;
    }

    // Nhánh 1: Khởi tạo SUPER_ADMIN đầu tiên bằng Google
    if (oauthState.flow === "setup") {
        try {
            const newAdmin = await prisma.$transaction(async (tx) => {
                const countInTx = await tx.user.count({
                    where: { role: { in: ADMIN_ROLES } }
                });
                if (countInTx > 0) {
                    throw new Error("SETUP_ALREADY_COMPLETED");
                }

                const existingByEmail = await tx.user.findFirst({
                    where: { email: { equals: profile.email, mode: "insensitive" } },
                    select: { userId: true }
                });
                if (existingByEmail) {
                    throw new Error("EMAIL_ALREADY_EXISTS");
                }

                const userId = await UserService.getOrGenerateUserId();
                const username = await UserService.deriveUniqueUsernameFromEmail(
                    profile.email,
                    oauthState.preferredUsername
                );

                return tx.user.create({
                    data: {
                        userId,
                        username,
                        email: profile.email,
                        password: null,
                        googleId: profile.sub,
                        role: Role.SUPER_ADMIN
                    },
                    select: {
                        id: true,
                        userId: true,
                        username: true,
                        role: true
                    }
                });
            });

            const userJwt = jwt.sign(
                {
                    id: newAdmin.id,
                    userId: newAdmin.userId,
                    username: newAdmin.username,
                    role: newAdmin.role
                },
                process.env.JWT_KEY!
            );

            req.session = { jwt: userJwt };
            res.redirect("/");
            return;
        } catch (err) {
            const msg = err instanceof Error ? err.message : "";
            if (msg === "SETUP_ALREADY_COMPLETED") {
                res.redirect("/auth/signup?error=setup_already_completed");
                return;
            }
            if (msg === "EMAIL_ALREADY_EXISTS") {
                res.redirect("/auth/signup?error=google_email_in_use");
                return;
            }
            console.error("Google setup error:", err);
            res.redirect("/auth/signup?error=google_auth_failed");
            return;
        }
    }

    // Nhánh 2: Đăng nhập bằng Google (chỉ cho phép tài khoản đã được cấp sẵn trong hệ thống)
    let matchedUser = await prisma.user.findUnique({
        where: { googleId: profile.sub }
    });

    if (!matchedUser) {
        matchedUser = await prisma.user.findFirst({
            where: {
                OR: [
                    { email: { equals: profile.email, mode: "insensitive" } },
                    { teacher: { email: { equals: profile.email, mode: "insensitive" } } },
                    { student: { email: { equals: profile.email, mode: "insensitive" } } }
                ]
            }
        });
    }

    if (!matchedUser) {
        res.redirect("/auth/signin?error=google_not_registered");
        return;
    }

    if (matchedUser.googleId && matchedUser.googleId !== profile.sub) {
        res.redirect("/auth/signin?error=google_account_mismatch");
        return;
    }

    if (!matchedUser.googleId || !matchedUser.email) {
        try {
            matchedUser = await prisma.user.update({
                where: { userId: matchedUser.userId },
                data: {
                    googleId: profile.sub,
                    email: matchedUser.email || profile.email
                }
            });
        } catch (err) {
            console.error("Failed to bind googleId:", err);
            res.redirect("/auth/signin?error=google_auth_failed");
            return;
        }
    }

    const userJwt = jwt.sign(
        {
            id: matchedUser.id,
            userId: matchedUser.userId,
            username: matchedUser.username,
            role: matchedUser.role
        },
        process.env.JWT_KEY!
    );

    req.session = { jwt: userJwt };
    res.redirect("/");
});

export { router as googleAuthRouter };
