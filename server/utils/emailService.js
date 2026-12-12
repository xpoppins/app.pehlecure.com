/**
 * pehleCURE Email Service (Resend HTTP API with safe non-production fallback)
 */

const RESEND_API_ENDPOINT = 'https://api.resend.com/emails';

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFromAddress() {
  return process.env.EMAIL_FROM || 'pehleCURE <onboarding@resend.dev>';
}

function buildResetOtpEmailHtml({ name, otp }) {
  const safeName = escapeHtml(name || 'there');
  const safeOtp = escapeHtml(otp);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>pehleCURE Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0E1B2C;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F2F7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(14,27,44,0.06);">
          <tr>
            <td style="background-color:#0E1B2C;padding:24px 28px;text-align:left;">
              <span style="font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#FFFFFF;">pehle</span><span style="font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#14B8A6;">CURE</span>
              <span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background-color:#FF6B2B;margin-left:6px;vertical-align:middle;"></span>
              <p style="margin:6px 0 0 0;font-size:12px;color:#94A3B8;font-weight:600;">Family Health &amp; Vitals Security</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 8px 0;font-size:15px;font-weight:600;color:#0E1B2C;">Hi ${safeName},</p>
              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#475569;">
                We received a request to reset your <strong>pehleCURE</strong> account password. Enter the 6-digit verification code below to continue:
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;">
                <tr>
                  <td align="center" style="background-color:#E6F7F5;border:1.5px solid #14B8A6;border-radius:16px;padding:20px 16px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:#0D9488;margin-bottom:8px;">
                      Verification Code
                    </div>
                    <div style="font-size:36px;font-weight:800;letter-spacing:10px;color:#0E1B2C;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;padding-left:10px;">
                      ${safeOtp}
                    </div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 14px 0;font-size:13px;line-height:1.5;color:#0E1B2C;background-color:#FFF7ED;border-left:3px solid #FF6B2B;padding:10px 14px;border-radius:8px;">
                <strong>Expires in 10 minutes.</strong> Never share this code with anyone—pehleCURE support will never ask for it.
              </p>

              <p style="margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#64748B;">
                If you didn't request this, you can safely ignore this email. Your password will remain unchanged.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;text-align:center;">
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                &copy; ${new Date().getFullYear()} pehleCURE Family Health Hub. Sent automatically for account security.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildPasswordChangedEmailHtml({ name, changedAt }) {
  const safeName = escapeHtml(name || 'there');
  const safeTimestamp = escapeHtml(changedAt);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>pehleCURE Password Updated</title>
</head>
<body style="margin:0;padding:0;background-color:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0E1B2C;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F2F7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(14,27,44,0.06);">
          <tr>
            <td style="background-color:#0E1B2C;padding:24px 28px;text-align:left;">
              <span style="font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#FFFFFF;">pehle</span><span style="font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#14B8A6;">CURE</span>
              <span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background-color:#FF6B2B;margin-left:6px;vertical-align:middle;"></span>
              <p style="margin:6px 0 0 0;font-size:12px;color:#94A3B8;font-weight:600;">Account Security Confirmation</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <div style="display:inline-block;padding:4px 12px;border-radius:9999px;background-color:#DCFCE7;color:#047857;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:14px;">
                Password Updated
              </div>
              <p style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#0E1B2C;">Hi ${safeName},</p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#475569;">
                Your <strong>pehleCURE</strong> account password was successfully updated. You can now sign in with your new password.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px 0;">
                <tr>
                  <td style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px 16px;font-size:13px;color:#334155;">
                    <strong>Updated on:</strong> ${safeTimestamp}
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#64748B;background-color:#FFF7ED;border-left:3px solid #FF6B2B;padding:10px 14px;border-radius:8px;">
                <strong>Security reminder:</strong> If you did not make this change, reset your password immediately or ask your Family Manager to secure your account.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;text-align:center;">
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                &copy; ${new Date().getFullYear()} pehleCURE Family Health Hub.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendViaResend({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  try {
    const response = await fetch(RESEND_API_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [to],
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error(`[pehleCURE Email] Resend API error (${response.status}):`, errText);
      return { sent: false, error: errText };
    }

    const data = await response.json().catch(() => ({}));
    return { sent: true, id: data.id };
  } catch (err) {
    console.error('[pehleCURE Email] Failed to call Resend API:', err?.message || err);
    return { sent: false, error: err?.message || 'Network error' };
  }
}

exports.sendPasswordResetOtpEmail = async ({ to, name, otp }) => {
  const subject = `${otp} is your pehleCURE password reset code`;
  const html = buildResetOtpEmailHtml({ name, otp });
  const text = `Hi ${name || 'there'},\n\nYour pehleCURE password reset code is: ${otp}\n\nThis code expires in 10 minutes. If you didn't request this, you can safely ignore this email.\n\n- pehleCURE Team`;

  const result = await sendViaResend({ to, subject, html, text });

  if (result.skipped && process.env.NODE_ENV !== 'production') {
    console.log(`[pehleCURE Dev Email Fallback] Password reset OTP for ${to}: ${otp} (expires in 10 mins)`);
  }

  return result;
};

exports.sendPasswordChangedEmail = async ({ to, name }) => {
  const changedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }) + ' IST';

  const subject = 'Your pehleCURE password was updated';
  const html = buildPasswordChangedEmailHtml({ name, changedAt });
  const text = `Hi ${name || 'there'},\n\nYour pehleCURE account password was updated on ${changedAt}.\n\nIf you did not make this change, please reset your password immediately or contact your Family Manager.\n\n- pehleCURE Team`;

  const result = await sendViaResend({ to, subject, html, text });

  if (result.skipped && process.env.NODE_ENV !== 'production') {
    console.log(`[pehleCURE Dev Email Fallback] Password changed confirmation for ${to} at ${changedAt}`);
  }

  return result;
};
