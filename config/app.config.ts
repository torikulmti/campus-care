import { getPublicEnv, getServerEnv } from '@/lib/config/env';

export const BRAND_CONFIG = {
  appName: 'Smart Campus IS',
  institutionName: 'Rabindra Maitree University',
  departmentTagline: 'Campus Operations & Student Service Desk',
  colors: {
    brandPrimary: '#F87941',
    brandPrimaryStrong: '#C84B17',
    brandSecondary: '#F9B095',
    canvasLight: '#FAF9F7',
    surfaceLight: '#FFFFFF',
    borderLight: '#E6DFD8',
    textPrimaryLight: '#1A1715',
    textSecondaryLight: '#554E48',
    textMutedLight: '#706760',
  },
} as const;

export function getClientAppConfig() {
  const pub = getPublicEnv();
  return {
    ...BRAND_CONFIG,
    appUrl: pub.appUrl,
    dataProvider: pub.dataProvider,
    apiBaseUrl: pub.apiBaseUrl,
    features: {
      enableDemoMode: pub.enableDemoMode,
      devAuthBypass: pub.devAuthBypass,
    },
    firebase: pub.firebase,
  };
}

export function getServerAppConfig() {
  const srv = getServerEnv();
  const pub = getPublicEnv();
  return {
    ...BRAND_CONFIG,
    appUrl: srv.appUrl,
    databaseUrl: srv.databaseUrl,
    auth: {
      firebaseProjectId: srv.firebaseProjectId,
      adminBootstrapEmails: srv.adminBootstrapEmails,
      enableDemoMode: pub.enableDemoMode,
    },
    email: {
      provider: srv.emailProvider,
      smtp: srv.smtp,
    },
  };
}
