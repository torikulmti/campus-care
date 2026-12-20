import { getServerAppConfig } from '@/config/app.config';
import type { EmailPort } from '@/lib/ports/email';
import { createConsoleEmailAdapter } from './console-email-adapter';
import { createSmtpEmailAdapter } from './smtp-email-adapter';

let cachedEmailPort: EmailPort | null = null;

export function getEmailAdapter(): EmailPort {
  if (cachedEmailPort) {
    return cachedEmailPort;
  }

  const config = getServerAppConfig();
  if (config.email.provider === 'console') {
    cachedEmailPort = createConsoleEmailAdapter();
  } else {
    cachedEmailPort = createSmtpEmailAdapter(config.email.smtp);
  }

  return cachedEmailPort;
}

export function resetEmailAdapterForTests(): void {
  cachedEmailPort = null;
}
