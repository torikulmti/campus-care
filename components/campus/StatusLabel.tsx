import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  Hourglass,
  RefreshCw,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus } from '@/lib/domain/types';
import { cn } from '@/lib/utils';

const STATUS_STYLE_MAP: Record<
  ComplaintStatus,
  { icon: LucideIcon; textClass: string }
> = {
  Pending: { icon: Clock, textClass: 'font-medium text-[var(--status-pending)]' },
  'In Progress': {
    icon: RefreshCw,
    textClass: 'font-medium text-[var(--status-progress)]',
  },
  'Awaiting Verification': {
    icon: Hourglass,
    textClass: 'font-medium text-brand',
  },
  Reopened: { icon: RotateCcw, textClass: 'font-semibold text-danger' },
  Resolved: {
    icon: CheckCircle2,
    textClass: 'font-medium text-[var(--status-resolved)]',
  },
};

const PRIORITY_STYLE_MAP: Record<
  ComplaintPriority,
  { icon?: LucideIcon; iconClass?: string; textClass: string }
> = {
  High: {
    icon: AlertCircle,
    iconClass: 'h-3.5 w-3.5 shrink-0',
    textClass: 'font-semibold text-danger',
  },
  Medium: {
    icon: Flag,
    iconClass: 'h-3 w-3 shrink-0',
    textClass: 'font-medium text-warning',
  },
  Low: {
    textClass: 'font-medium text-muted-foreground',
  },
};

export function StatusLabel({
  status,
  className,
}: {
  status: ComplaintStatus;
  className?: string;
}) {
  const { icon: Icon, textClass } = STATUS_STYLE_MAP[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap text-xs',
        textClass,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function PriorityLabel({
  priority,
  className,
}: {
  priority: ComplaintPriority;
  className?: string;
}) {
  const { icon: Icon, iconClass, textClass } = PRIORITY_STYLE_MAP[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap text-xs',
        textClass,
        className
      )}
    >
      {Icon && <Icon className={iconClass} aria-hidden="true" />}
      <span>{priority}</span>
    </span>
  );
}
