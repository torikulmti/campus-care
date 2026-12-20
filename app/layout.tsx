import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { CampusDataProvider } from '@/lib/providers/CampusDataProvider';
import { AppErrorBoundary } from '@/components/campus/AppErrorBoundary';
import { ThemedToaster } from '@/components/providers/ThemedToaster';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Smart Campus IS — Complaint & Service Management System',
  description:
    'Smart Campus Complaint and Service Management System for students to submit and track campus issues and administrators to review and resolve service requests.',
  openGraph: {
    title: 'Smart Campus IS — Complaint & Service Management System',
    description:
      'Smart Campus Complaint and Service Management System for students to submit and track campus issues and administrators to review and resolve service requests.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Smart Campus IS — Complaint & Service Management System',
    description:
      'Smart Campus Complaint and Service Management System for students to submit and track campus issues and administrators to review and resolve service requests.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased transition-colors duration-200"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--brand-primary-strong)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--brand-primary-foreground)]"
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <AppErrorBoundary>
            <CampusDataProvider>
              {children}
              <ThemedToaster />
            </CampusDataProvider>
          </AppErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}
