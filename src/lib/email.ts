import nodemailer from "nodemailer";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { EVENT_CONFIG, CATEGORY_MAP, type CategoryCode } from "../../event.config";
import { logAudit } from "./audit";

export interface SendEmailOptions {
  to: string;
  name: string;
  code: string;
  category: CategoryCode;
  qrToken: string;
  pngBase64?: string; // raw base64 without data URL prefix
  linkOnly?: boolean;
}

export function buildPassEmailHtml(opts: {
  name: string;
  code: string;
  category: CategoryCode;
  findPassUrl: string;
  linkOnly: boolean;
}): string {
  const cat = CATEGORY_MAP[opts.category];
  return `<!DOCTYPE html>
<html lang="te">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${EVENT_CONFIG.englishTitle} — Pass ${opts.code}</title>
</head>
<body style="margin:0;padding:0;background-color:#FBF4E4;font-family:Arial,Helvetica,sans-serif;color:#2A0E12;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FBF4E4;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:2px solid #C8962E;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#7A1424;padding:24px 24px 18px;text-align:center;border-bottom:4px solid #F6C21C;">
              <div style="color:#F6C21C;font-size:24px;font-weight:700;line-height:1.3;">${EVENT_CONFIG.teluguTitle}</div>
              <div style="color:#FBF4E4;font-size:17px;font-weight:700;margin-top:4px;">${EVENT_CONFIG.englishTitle}</div>
              <div style="color:#F6C21C;font-size:12px;margin-top:8px;">${EVENT_CONFIG.organisersLine}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 8px;font-size:16px;font-weight:700;color:#7A1424;">నమస్కారం ${opts.name} గారు / Dear ${opts.name},</p>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
                ${
                  opts.linkOnly
                    ? "మీ రిజిస్ట్రేషన్ విజయవంతమైంది. మీ డిజిటల్ ఐడీ కార్డును క్రింది లింక్ ద్వారా డౌన్‌లోడ్ చేసుకోవచ్చు.<br/>Your registration is confirmed. You can open and download your digital ID pass using the link below."
                    : "మీ రిజిస్ట్రేషన్ విజయవంతమైంది. మీ డిజిటల్ ఐడీ కార్డు (PNG) ఈ ఇమెయిల్‌కు జతచేయబడింది.<br/>Your registration is confirmed. Your digital ID pass (PNG) is attached to this email."
                }
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FBF4E4;border:1px solid #C8962E;border-radius:8px;margin-bottom:18px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:12px;color:#7A1424;font-weight:700;">REGISTRATION CODE / నమోదు సంఖ్య</div>
                    <div style="font-size:22px;font-weight:800;font-family:monospace;color:#B3202A;letter-spacing:1px;margin-top:4px;">${opts.code}</div>
                    <div style="font-size:13px;color:#2A0E12;margin-top:6px;">${cat.teluguLabel} · ${cat.englishLabel}</div>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;margin:20px 0;">
                <a href="${opts.findPassUrl}" style="display:inline-block;background-color:#B3202A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:12px 24px;border-radius:8px;border:2px solid #F6C21C;">
                  Open Your Pass / మీ పాస్ చూడండి
                </a>
              </div>

              <hr style="border:none;border-top:1px solid #E5D5B5;margin:20px 0;" />

              <div style="font-size:14px;line-height:1.6;">
                <div style="font-weight:700;color:#7A1424;">తేదీలు / Dates:</div>
                <div>${EVENT_CONFIG.dates.day1.teluguDateText} (${EVENT_CONFIG.dates.day1.dateText}) · ${EVENT_CONFIG.dates.day1.timings}</div>
                <div>${EVENT_CONFIG.dates.day2.teluguDateText} (${EVENT_CONFIG.dates.day2.dateText}) · ${EVENT_CONFIG.dates.day2.timings}</div>

                <div style="font-weight:700;color:#7A1424;margin-top:12px;">వేదిక / Venue:</div>
                <div><strong>${EVENT_CONFIG.venue.name}</strong></div>
                <div>${EVENT_CONFIG.venue.fullAddress}</div>
              </div>

              <div style="text-align:center;margin-top:18px;">
                <a href="${EVENT_CONFIG.venue.googleMapsUrl}" style="display:inline-block;background-color:#F6C21C;color:#7A1424;text-decoration:none;font-weight:700;font-size:14px;padding:10px 20px;border-radius:8px;">
                  Open in Maps / మ్యాప్‌లో చూడండి
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#7A1424;color:#FBF4E4;text-align:center;padding:14px;font-size:12px;">
              ${EVENT_CONFIG.teluguTitle} · ${EVENT_CONFIG.englishTitle}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

let smtpRoundRobin = 0;

async function trySendViaSmtp(
  opts: SendEmailOptions,
  subject: string,
  html: string,
  linkOnly: boolean
): Promise<{ ok: boolean; error?: string } | null> {
  const users = (process.env.SMTP_USER || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const passes = (process.env.SMTP_PASS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (users.length === 0 || passes.length === 0) return null;

  const idx = smtpRoundRobin % users.length;
  smtpRoundRobin++;
  const user = users[idx];
  const pass = passes[idx] || passes[0];

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || "465");
  const senderName = process.env.BREVO_SENDER_NAME || EVENT_CONFIG.englishTitle;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: `"${senderName}" <${user}>`,
      to: opts.to,
      subject,
      html,
      attachments:
        !linkOnly && opts.pngBase64
          ? [
              {
                filename: `${opts.code}.png`,
                content: Buffer.from(opts.pngBase64, "base64"),
                contentType: "image/png",
              },
            ]
          : undefined,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "SMTP error" };
  }
}

export async function sendBrevoEmail(opts: SendEmailOptions): Promise<{ ok: boolean; error?: string }> {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const findPassUrl = `${appUrl}/pass/${encodeURIComponent(opts.code)}?token=${encodeURIComponent(opts.qrToken)}`;
  const linkOnly = Boolean(opts.linkOnly || !opts.pngBase64);
  const subject = `${EVENT_CONFIG.teluguTitle} | Pass ${opts.code} — ${EVENT_CONFIG.englishTitle}`;
  const htmlContent = buildPassEmailHtml({
    name: opts.name,
    code: opts.code,
    category: opts.category,
    findPassUrl,
    linkOnly,
  });

  // 1. Try SMTP first (Gmail 500/day per account or Google Workspace 2,000/day)
  const smtpRes = await trySendViaSmtp(opts, subject, htmlContent, linkOnly);
  if (smtpRes?.ok) return smtpRes;

  // 2. Fallback to Brevo REST API (300/day free)
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || EVENT_CONFIG.englishTitle;

  if (!apiKey || !senderEmail) {
    return (
      smtpRes || {
        ok: false,
        error: "Configure SMTP_USER/SMTP_PASS (Gmail/Workspace) or BREVO_API_KEY",
      }
    );
  }

  const payload: Record<string, unknown> = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: opts.to, name: opts.name }],
    subject,
    htmlContent,
  };

  if (!linkOnly && opts.pngBase64) {
    payload.attachment = [
      {
        name: `${opts.code}.png`,
        content: opts.pngBase64,
      },
    ];
  }

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: `Brevo ${res.status}: ${text.slice(0, 300)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export const TWO_MINUTES_MS = 2 * 60 * 1000;
export const MAX_EMAIL_ATTEMPTS = 3;

export async function processEmailQueueBatch(
  db: Firestore,
  options: { batchSize?: number; nowMs?: number; sender?: typeof sendBrevoEmail } = {}
): Promise<{ processed: number; sent: number; failed: number }> {
  const batchSize = options.batchSize ?? 15;
  const nowMs = options.nowMs ?? Date.now();
  const sender = options.sender ?? sendBrevoEmail;

  const snap = await db
    .collection("email_queue")
    .where("status", "==", "pending")
    .where("nextRetryAt", "<=", nowMs)
    .limit(batchSize)
    .get();

  let processed = 0;
  let sent = 0;
  let failed = 0;

  for (const doc of snap.docs) {
    const item = doc.data();
    // Wait at least 2 minutes from registration before sending link-only fallback
    if (nowMs - item.createdAt < TWO_MINUTES_MS && item.attempts === 0) {
      continue;
    }

    processed++;
    const res = await sender({
      to: item.to,
      name: item.name,
      code: item.code,
      category: item.category,
      qrToken: item.qrToken,
      linkOnly: true,
    });

    if (res.ok) {
      sent++;
      await doc.ref.update({
        status: "link_only_sent",
        attempts: item.attempts + 1,
        lastError: null,
        updatedAt: nowMs,
      });
      await db.collection("registrations").doc(item.code).update({
        emailStatus: "link_only_sent",
        updatedAt: new Date(nowMs).toISOString(),
      });
      await db
        .collection("stats")
        .doc("summary")
        .set(
          {
            email: {
              linkOnly: FieldValue.increment(1),
              pending: FieldValue.increment(-1),
            },
          },
          { merge: true }
        );
      await logAudit(db, {
        action: "email_link_only",
        code: item.code,
        actor: "system:email_queue",
        details: { to: item.to, attempt: item.attempts + 1 },
      });
    } else {
      const nextAttempts = item.attempts + 1;
      const exhausted = nextAttempts >= MAX_EMAIL_ATTEMPTS;
      failed++;
      const backoffMs = Math.pow(2, nextAttempts) * 60_000;
      await doc.ref.update({
        status: exhausted ? "failed" : "pending",
        attempts: nextAttempts,
        lastError: res.error || "Unknown error",
        nextRetryAt: exhausted ? nowMs : nowMs + backoffMs,
        updatedAt: nowMs,
      });
      if (exhausted) {
        await db.collection("registrations").doc(item.code).update({
          emailStatus: "failed",
          updatedAt: new Date(nowMs).toISOString(),
        });
        await db
          .collection("stats")
          .doc("summary")
          .set(
            {
              email: {
                failed: FieldValue.increment(1),
                pending: FieldValue.increment(-1),
              },
            },
            { merge: true }
          );
        await logAudit(db, {
          action: "email_failed",
          code: item.code,
          actor: "system:email_queue",
          details: { to: item.to, error: res.error },
        });
      }
    }
  }

  return { processed, sent, failed };
}
