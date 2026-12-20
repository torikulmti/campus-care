import nodemailer from 'nodemailer';
import type { EmailPort, EmailSendPayload, EmailSendResult } from '@/lib/ports/email';

export interface SmtpAdapterConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
}

export function createSmtpEmailAdapter(config: SmtpAdapterConfig): EmailPort {
  const hasCredentials = Boolean(config.user.trim() && config.pass.trim());

  const createTransporter = () => {
    if (!hasCredentials) {
      throw new Error(
        'SMTP_USER and SMTP_PASS are required when EMAIL_PROVIDER="smtp".'
      );
    }

    return nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  };

  return {
    providerId: 'smtp',

    async send(payload: EmailSendPayload): Promise<EmailSendResult> {
      const transporter = createTransporter();
      const recipients = Array.isArray(payload.to) ? payload.to : [payload.to];

      const info = await transporter.sendMail({
        from: `"${config.fromName}" <${config.fromEmail}>`,
        to: recipients.join(', '),
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        replyTo: payload.replyTo,
      });

      const accepted = (info.accepted ?? []).map((item) =>
        typeof item === 'string'
          ? item
          : typeof item === 'object' && item !== null && 'address' in item
            ? String((item as { address: unknown }).address)
            : String(item)
      );

      return {
        provider: 'smtp',
        messageId: info.messageId || `smtp-${Date.now()}`,
        accepted,
      };
    },

    async verifyConnection(): Promise<boolean> {
      if (!hasCredentials) return false;
      const transporter = createTransporter();
      await transporter.verify();
      return true;
    },
  };
}
