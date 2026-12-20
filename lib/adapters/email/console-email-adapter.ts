import type { EmailPort, EmailSendPayload, EmailSendResult } from '@/lib/ports/email';

export interface CapturedConsoleEmail extends EmailSendPayload {
  sentAt: string;
  messageId: string;
}

export function createConsoleEmailAdapter(): EmailPort & {
  getSentEmails: () => CapturedConsoleEmail[];
  clearSentEmails: () => void;
} {
  const outbox: CapturedConsoleEmail[] = [];

  return {
    providerId: 'console',

    async send(payload: EmailSendPayload): Promise<EmailSendResult> {
      const recipients = Array.isArray(payload.to) ? payload.to : [payload.to];
      const messageId = `console-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;

      outbox.push({
        ...payload,
        messageId,
        sentAt: new Date().toISOString(),
      });

      console.info(
        `[ConsoleEmailAdapter] -> to=${recipients.join(', ')} subject="${payload.subject}" id=${messageId}`
      );

      return {
        provider: 'console',
        messageId,
        accepted: recipients,
      };
    },

    async verifyConnection(): Promise<boolean> {
      return true;
    },

    getSentEmails() {
      return [...outbox];
    },

    clearSentEmails() {
      outbox.length = 0;
    },
  };
}
