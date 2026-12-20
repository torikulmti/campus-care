export type EmailProviderId = 'smtp' | 'console';

export interface EmailSendPayload {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailSendResult {
  provider: EmailProviderId;
  messageId: string;
  accepted: string[];
}

export interface EmailSenderPort {
  send(payload: EmailSendPayload): Promise<EmailSendResult>;
}

export interface EmailHealthPort {
  verifyConnection(): Promise<boolean>;
}

/**
 * Hexagonal Port for transactional email delivery.
 * Implementations can be swapped (Google SMTP, Resend, Postmark, SES, Console)
 * without touching domain logic or API route handlers.
 */
export interface EmailPort extends EmailSenderPort, EmailHealthPort {
  readonly providerId: EmailProviderId;
}
