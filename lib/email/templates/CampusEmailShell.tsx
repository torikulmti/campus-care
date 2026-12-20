import * as React from 'react';
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Text,
} from 'react-email';
import type { ComplaintPriority, ComplaintStatus } from '@/lib/domain/types';

export interface EmailMetaRow {
  label: string;
  value: string;
}

interface CampusEmailShellProps {
  previewText: string;
  eyebrow: string;
  heading: string;
  intro: string;
  referenceCode?: string;
  status?: ComplaintStatus;
  priority?: ComplaintPriority;
  metaRows: EmailMetaRow[];
  nextSteps?: string[];
  noteTitle?: string;
  noteBody?: string;
  ctaLabel: string;
  ctaHref: string;
  footerHint?: string;
}

export function formatReporter(complaint: {
  userName: string;
  userEmail: string;
  userStudentId?: string | null;
}): string {
  return complaint.userStudentId
    ? `${complaint.userName} (${complaint.userStudentId}) · ${complaint.userEmail}`
    : `${complaint.userName} (${complaint.userEmail})`;
}

const STATUS_BADGE_STYLES: Record<
  ComplaintStatus,
  { bg: string; border: string; text: string }
> = {
  Pending: { bg: '#FEF3C7', border: '#FDE68A', text: '#92400E' },
  'In Progress': { bg: '#DBEAFE', border: '#BFDBFE', text: '#1E40AF' },
  'Awaiting Verification': {
    bg: '#FEF1EA',
    border: '#F9B095',
    text: '#9A3412',
  },
  Reopened: { bg: '#FEE2E2', border: '#FECACA', text: '#991B1B' },
  Resolved: { bg: '#DCFCE7', border: '#BBF7D0', text: '#166534' },
};

const LIFECYCLE_STEPS: Array<{ key: ComplaintStatus; label: string }> = [
  { key: 'Pending', label: 'Submitted' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Awaiting Verification', label: 'Student Verify' },
  { key: 'Resolved', label: 'Resolved' },
];

function resolveStepIndex(status: ComplaintStatus): number {
  switch (status) {
    case 'Pending':
      return 0;
    case 'In Progress':
    case 'Reopened':
      return 1;
    case 'Awaiting Verification':
      return 2;
    case 'Resolved':
      return 3;
  }
}

export function CampusEmailShell({
  previewText,
  eyebrow,
  heading,
  intro,
  referenceCode,
  status,
  priority,
  metaRows,
  nextSteps,
  noteTitle,
  noteBody,
  ctaLabel,
  ctaHref,
  footerHint,
}: CampusEmailShellProps) {
  const badge = status ? STATUS_BADGE_STYLES[status] : null;
  const activeStep = status ? resolveStepIndex(status) : -1;

  return (
    <Html lang="en">
      <Head />
      <Preview>{previewText}</Preview>
      <Body style={styles.body}>
        <Container style={styles.outerContainer}>
          {/* Institutional Header */}
          <Section style={styles.topHeader}>
            <Row>
              <Column>
                <Text style={styles.brandMark}>
                  <span style={styles.brandDot}>&#9632;</span> SMART CAMPUS IS
                </Text>
                <Text style={styles.institutionLine}>
                  Rabindra Maitree University · Campus Service Desk
                </Text>
              </Column>
              {referenceCode ? (
                <Column align="right">
                  <Text style={styles.refPill}>{referenceCode}</Text>
                </Column>
              ) : null}
            </Row>
          </Section>

          {/* Main Card */}
          <Section style={styles.card}>
            {/* Signature Ember Coral Accent Bar */}
            <div style={styles.accentBar} />

            <Section style={styles.cardInner}>
              <Text style={styles.eyebrow}>{eyebrow}</Text>
              <Heading as="h1" style={styles.heading}>
                {heading}
              </Heading>
              <Text style={styles.intro}>{intro}</Text>

              {nextSteps && nextSteps.length > 0 ? (
                <Section style={styles.nextStepsBox}>
                  <Text style={styles.nextStepsTitle}>Next steps</Text>
                  {nextSteps.map((step, index) => (
                    <Text key={step} style={styles.nextStepLine}>
                      <span style={styles.nextStepNumber}>{index + 1}.</span>{' '}
                      {step}
                    </Text>
                  ))}
                </Section>
              ) : null}

              {badge && status ? (
                <Section style={styles.badgeStrip}>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: badge.bg,
                      borderColor: badge.border,
                      color: badge.text,
                    }}
                  >
                    {status}
                  </span>
                  {priority ? (
                    <span style={styles.priorityText}>
                      &nbsp;&nbsp;·&nbsp;&nbsp;Priority:{' '}
                      <strong>{priority}</strong>
                    </span>
                  ) : null}
                </Section>
              ) : null}

              {status ? (
              <Section style={styles.stepperBox}>
                <Row>
                  {LIFECYCLE_STEPS.map((step, index) => {
                    const reached = index <= activeStep;
                    const barColor =
                      status === 'Reopened' && index === 1
                        ? '#B91C1C'
                        : reached
                          ? '#F87941'
                          : '#E6DFD8';
                    return (
                      <Column
                        key={step.key}
                        style={{
                          width: '25%',
                          paddingRight: index < 3 ? '6px' : '0',
                        }}
                      >
                        <div
                          style={{
                            height: '4px',
                            borderRadius: '4px',
                            backgroundColor: barColor,
                            marginBottom: '6px',
                          }}
                        />
                        <Text
                          style={{
                            ...styles.stepLabel,
                            color: reached ? '#1A1715' : '#706760',
                            fontWeight: reached ? 600 : 400,
                          }}
                        >
                          {status === 'Reopened' && index === 1
                            ? 'Reopened'
                            : step.label}
                        </Text>
                      </Column>
                    );
                  })}
                </Row>
              </Section>
              ) : null}

              {/* Structured Metadata Table */}
              <Section style={styles.metaTable}>
                {metaRows.map((row, idx) => (
                  <Row
                    key={row.label}
                    style={{
                      borderBottom:
                        idx < metaRows.length - 1
                          ? '1px solid #EFEAE4'
                          : 'none',
                    }}
                  >
                    <Column style={styles.metaLabelCell}>
                      <Text style={styles.metaLabel}>{row.label}</Text>
                    </Column>
                    <Column style={styles.metaValueCell}>
                      <Text style={styles.metaValue}>{row.value}</Text>
                    </Column>
                  </Row>
                ))}
              </Section>

              {/* Highlighted Note Callout */}
              {noteBody ? (
                <Section style={styles.noteBox}>
                  <Text style={styles.noteTitle}>
                    {noteTitle || 'Latest Update Note'}
                  </Text>
                  <Text style={styles.noteBody}>{noteBody}</Text>
                </Section>
              ) : null}

              {/* Primary CTA */}
              <Section style={styles.ctaSection}>
                <Button href={ctaHref} style={styles.ctaButton}>
                  {ctaLabel}
                </Button>
              </Section>

              <Hr style={styles.divider} />

              <Text style={styles.footerText}>
                {footerHint ||
                  'This is an automated service notification from Smart Campus IS (Rabindra Maitree University).'}
              </Text>
            </Section>
          </Section>

          <Text style={styles.legalNote}>
            Smart Campus IS · Department of Campus Facilities &amp; IT Operations
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const styles: Record<string, React.CSSProperties> = {
  body: {
    backgroundColor: '#FAF9F7',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    margin: 0,
    padding: '28px 12px',
    color: '#1A1715',
  },
  outerContainer: {
    maxWidth: '600px',
    margin: '0 auto',
  },
  topHeader: {
    padding: '0 4px 14px 4px',
  },
  brandMark: {
    margin: 0,
    fontSize: '12px',
    fontWeight: 700,
    letterSpacing: '0.12em',
    color: '#1A1715',
  },
  brandDot: {
    color: '#F87941',
  },
  institutionLine: {
    margin: '3px 0 0 0',
    fontSize: '12px',
    color: '#706760',
  },
  refPill: {
    display: 'inline-block',
    margin: 0,
    padding: '5px 10px',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E6DFD8',
    borderRadius: '6px',
    fontFamily:
      "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSize: '12px',
    fontWeight: 600,
    color: '#1A1715',
  },
  card: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E6DFD8',
    borderRadius: '14px',
    overflow: 'hidden',
  },
  accentBar: {
    height: '4px',
    width: '100%',
    background: 'linear-gradient(90deg, #C84B17 0%, #F87941 60%, #F9B095 100%)',
  },
  cardInner: {
    padding: '28px 28px 24px 28px',
  },
  eyebrow: {
    margin: '0 0 6px 0',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: '#C84B17',
  },
  heading: {
    margin: '0 0 10px 0',
    fontSize: '22px',
    lineHeight: '28px',
    fontWeight: 700,
    color: '#1A1715',
  },
  intro: {
    margin: '0 0 18px 0',
    fontSize: '14px',
    lineHeight: '22px',
    color: '#554E48',
  },
  badgeStrip: {
    marginBottom: '18px',
  },
  statusBadge: {
    display: 'inline-block',
    padding: '4px 10px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '12px',
    fontWeight: 600,
  },
  priorityText: {
    fontSize: '12px',
    color: '#554E48',
  },
  stepperBox: {
    marginBottom: '20px',
  },
  stepLabel: {
    margin: 0,
    fontSize: '11px',
    lineHeight: '14px',
  },
  metaTable: {
    backgroundColor: '#FAF9F7',
    border: '1px solid #E6DFD8',
    borderRadius: '10px',
    padding: '4px 14px',
    marginBottom: '18px',
  },
  metaLabelCell: {
    width: '34%',
    padding: '9px 8px 9px 0',
    verticalAlign: 'top',
  },
  metaValueCell: {
    width: '66%',
    padding: '9px 0',
    verticalAlign: 'top',
  },
  metaLabel: {
    margin: 0,
    fontSize: '12px',
    color: '#706760',
  },
  metaValue: {
    margin: 0,
    fontSize: '13px',
    fontWeight: 600,
    color: '#1A1715',
  },
  noteBox: {
    backgroundColor: '#FEF1EA',
    borderLeft: '3px solid #F87941',
    borderRadius: '0 8px 8px 0',
    padding: '12px 14px',
    marginBottom: '22px',
  },
  noteTitle: {
    margin: '0 0 4px 0',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: '#9A3412',
  },
  noteBody: {
    margin: 0,
    fontSize: '13px',
    lineHeight: '20px',
    color: '#1A1715',
  },
  ctaSection: {
    marginTop: '4px',
    marginBottom: '22px',
  },
  ctaButton: {
    backgroundColor: '#C84B17',
    color: '#FFFFFF',
    fontSize: '14px',
    fontWeight: 600,
    padding: '12px 22px',
    borderRadius: '8px',
    textDecoration: 'none',
    display: 'inline-block',
  },
  nextStepsBox: {
    backgroundColor: '#FAF9F7',
    border: '1px solid #E6DFD8',
    borderRadius: '10px',
    padding: '12px 14px',
    marginBottom: '18px',
  },
  nextStepsTitle: {
    margin: '0 0 8px 0',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    color: '#9A3412',
  },
  nextStepLine: {
    margin: '0 0 6px 0',
    fontSize: '13px',
    lineHeight: '19px',
    color: '#1A1715',
  },
  nextStepNumber: {
    fontWeight: 700,
    color: '#C84B17',
  },
  divider: {
    borderColor: '#E6DFD8',
    margin: '0 0 14px 0',
  },
  footerText: {
    margin: 0,
    fontSize: '12px',
    lineHeight: '18px',
    color: '#706760',
  },
  legalNote: {
    margin: '16px 0 0 0',
    textAlign: 'center',
    fontSize: '11px',
    color: '#706760',
  },
};
