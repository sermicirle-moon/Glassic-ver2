import crypto from 'crypto';
import type { Request } from 'express';

export interface GoogleUserProfile {
    sub: string;
    email: string;
    emailVerified: boolean;
    name: string;
}

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo';

export class GoogleOAuthService {
    static isConfigured(): boolean {
        return Boolean(
            process.env.GOOGLE_CLIENT_ID?.trim() &&
            process.env.GOOGLE_CLIENT_SECRET?.trim()
        );
    }

    static buildRedirectUri(req: Request): string {
        const configuredBase = process.env.APP_BASE_URL?.trim();
        if (configuredBase) {
            return `${configuredBase.replace(/\/+$/, '')}/api/users/auth/google/callback`;
        }

        const forwardedProto = req.headers['x-forwarded-proto'];
        const proto = Array.isArray(forwardedProto)
            ? forwardedProto[0]
            : (forwardedProto?.split(',')[0]?.trim() || req.protocol || 'https');
        const host = req.get('host');
        return `${proto}://${host}/api/users/auth/google/callback`;
    }

    static createStateAndPkce(): {
        state: string;
        codeVerifier: string;
        codeChallenge: string;
    } {
        const state = crypto.randomBytes(32).toString('hex');
        const codeVerifier = crypto.randomBytes(32).toString('base64url');
        const codeChallenge = crypto
            .createHash('sha256')
            .update(codeVerifier)
            .digest('base64url');

        return { state, codeVerifier, codeChallenge };
    }

    static safeCompare(a: string, b: string): boolean {
        const bufA = Buffer.from(a, 'utf8');
        const bufB = Buffer.from(b, 'utf8');
        if (bufA.length !== bufB.length) return false;
        return crypto.timingSafeEqual(bufA, bufB);
    }

    static buildAuthUrl(params: {
        state: string;
        codeChallenge: string;
        redirectUri: string;
    }): string {
        const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
        if (!clientId) {
            throw new Error('GOOGLE_CLIENT_ID chưa được cấu hình');
        }

        const url = new URL(GOOGLE_AUTH_ENDPOINT);
        url.searchParams.set('client_id', clientId);
        url.searchParams.set('redirect_uri', params.redirectUri);
        url.searchParams.set('response_type', 'code');
        url.searchParams.set('scope', 'openid email profile');
        url.searchParams.set('state', params.state);
        url.searchParams.set('code_challenge', params.codeChallenge);
        url.searchParams.set('code_challenge_method', 'S256');
        url.searchParams.set('prompt', 'select_account');

        return url.toString();
    }

    static async exchangeCodeForProfile(params: {
        code: string;
        codeVerifier: string;
        redirectUri: string;
    }): Promise<GoogleUserProfile> {
        const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

        if (!clientId || !clientSecret) {
            throw new Error('Thiếu cấu hình GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET');
        }

        const tokenBody = new URLSearchParams({
            code: params.code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: params.redirectUri,
            grant_type: 'authorization_code',
            code_verifier: params.codeVerifier
        });

        const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: tokenBody.toString(),
            signal: AbortSignal.timeout(10000)
        });

        if (!tokenRes.ok) {
            const errText = await tokenRes.text().catch(() => '');
            throw new Error(`Google token exchange failed (${tokenRes.status}): ${errText}`);
        }

        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) {
            throw new Error('Google không trả về access_token hợp lệ');
        }

        const profileRes = await fetch(GOOGLE_USERINFO_ENDPOINT, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${tokenData.access_token}`
            },
            signal: AbortSignal.timeout(10000)
        });

        if (!profileRes.ok) {
            const errText = await profileRes.text().catch(() => '');
            throw new Error(`Google userinfo failed (${profileRes.status}): ${errText}`);
        }

        const profileData = (await profileRes.json()) as {
            sub?: string;
            email?: string;
            email_verified?: boolean;
            name?: string;
        };

        if (!profileData.sub || !profileData.email) {
            throw new Error('Google không trả về đầy đủ định danh sub/email');
        }

        return {
            sub: profileData.sub,
            email: profileData.email.trim().toLowerCase(),
            emailVerified: Boolean(profileData.email_verified),
            name: (profileData.name || '').trim()
        };
    }
}
