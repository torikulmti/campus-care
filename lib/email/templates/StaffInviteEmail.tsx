import * as React from 'react';
import type { StaffDirectoryMember } from '@/lib/domain/types';
import { CampusEmailShell } from './CampusEmailShell';

interface StaffInviteEmailProps {
  member: StaffDirectoryMember;
  appUrl: string;
}

export function StaffInviteEmail({ member, appUrl }: StaffInviteEmailProps) {
  const registerUrl = `${appUrl.replace(/\/$/, '')}/register?email=${encodeURIComponent(member.email)}`;

  return (
    <CampusEmailShell
      previewText={`Activate your Smart Campus staff account for ${member.department}.`}
      eyebrow="Staff Invitation"
      heading="Activate your staff account"
      intro={`Hi ${member.name}, you have been added as maintenance staff in ${member.department} on the Smart Campus IS portal at Rabindra Maitree University. Sign in with the exact email below to unlock your staff portal.`}
      metaRows={[
        { label: 'Technician', value: member.name },
        { label: 'Department', value: member.department },
        { label: 'Sign-in Email', value: member.email },
      ]}
      nextSteps={[
        'Tap the activation button below',
        'Continue with Google using the email above — or create a password account with it',
        'Your staff portal unlocks automatically on first sign-in',
      ]}
      noteTitle="Why you received this"
      noteBody="A campus administrator added you as a maintenance technician. If you were not expecting this invitation, you can ignore this email."
      ctaLabel="Activate Staff Account"
      ctaHref={registerUrl}
      footerHint="Use the same email address for every sign-in so your assigned tickets, workload, and portal access stay linked to this invitation."
    />
  );
}
