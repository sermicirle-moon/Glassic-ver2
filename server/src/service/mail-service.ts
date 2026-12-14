const RESEND_API_ENDPOINT = 'https://api.resend.com/emails';

const escapeHtml = (value: string): string =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

export class MailService {
    static isConfigured(): boolean {
        return Boolean(process.env.RESEND_API_KEY?.trim());
    }

    static async sendPasswordResetOtp(params: {
        to: string;
        username: string;
        otp: string;
        expiresMinutes?: number;
    }): Promise<void> {
        const expiresMinutes = params.expiresMinutes ?? 10;
        const apiKey = process.env.RESEND_API_KEY?.trim();
        const from = process.env.MAIL_FROM?.trim() || 'Glassic <noreply@glassic.software>';

        if (!apiKey) {
            if (process.env.NODE_ENV !== 'production') {
                console.log(
                    `[DEV MAIL FALLBACK] OTP đặt lại mật khẩu cho ${params.username} (${params.to}): ${params.otp} (hiệu lực ${expiresMinutes} phút)`
                );
                return;
            }
            throw new Error('Dịch vụ gửi email (RESEND_API_KEY) chưa được cấu hình trên máy chủ');
        }

        const safeUsername = escapeHtml(params.username);
        const safeOtp = escapeHtml(params.otp);

        const text = [
            `Xin chào ${params.username},`,
            '',
            `Mã xác thực OTP để đặt lại mật khẩu tài khoản Glassic của bạn là: ${params.otp}`,
            `Mã này có hiệu lực trong ${expiresMinutes} phút và chỉ sử dụng được một lần.`,
            '',
            'Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này và không chia sẻ mã cho bất kỳ ai.',
            '',
            'Hệ thống quản lý lớp học Glassic'
        ].join('\n');

        const html = `
<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background-color:#f8f9fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#212529;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #dee2e6;border-radius:4px;overflow:hidden;">
    <div style="padding:16px 24px;border-bottom:1px solid #dee2e6;background:#f8f9fa;">
      <div style="font-size:12px;color:#6c757d;text-transform:uppercase;letter-spacing:0.5px;">Hệ thống Glassic</div>
      <div style="font-size:18px;font-weight:700;color:#212529;margin-top:4px;">Mã xác thực đặt lại mật khẩu</div>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;">Xin chào <strong>${safeUsername}</strong>,</p>
      <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#495057;">
        Hệ thống nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng nhập mã OTP 6 chữ số dưới đây:
      </p>
      <div style="text-align:center;margin:20px 0;padding:16px;background:#f8f9fa;border:1px solid #ced4da;border-radius:4px;">
        <span style="font-family:Consolas,Monaco,'Courier New',monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:#212529;">${safeOtp}</span>
      </div>
      <p style="margin:0 0 8px 0;font-size:13px;color:#495057;">
        Mã có hiệu lực trong <strong>${expiresMinutes} phút</strong> và chỉ sử dụng được một lần.
      </p>
      <p style="margin:0;font-size:12px;color:#6c757d;line-height:1.5;">
        Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này và tuyệt đối không chia sẻ mã OTP với bất kỳ ai.
      </p>
    </div>
  </div>
</body>
</html>`.trim();

        const response = await fetch(RESEND_API_ENDPOINT, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                from,
                to: [params.to],
                subject: `[Glassic] Mã OTP đặt lại mật khẩu: ${params.otp}`,
                html,
                text
            }),
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            const errBody = await response.text().catch(() => '');
            throw new Error(`Resend API error (${response.status}): ${errBody}`);
        }
    }
}
