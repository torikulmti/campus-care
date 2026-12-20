'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { resolveNotificationEmails } from '@/lib/domain/complaints';
import {
  createComplaintSchema,
  type CreateComplaintFormValues,
} from '@/lib/domain/schemas';
import type {
  ComplaintAttachment,
  ComplaintCategory,
  ComplaintPriority,
} from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { AttachmentUploader } from '@/components/campus/attachments/AttachmentUploader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const PRIORITIES: Array<{
  value: ComplaintPriority;
  label: string;
  hint: string;
}> = [
  { value: 'Low', label: 'Low', hint: 'Routine upkeep' },
  { value: 'Medium', label: 'Medium', hint: 'Disrupts normal use' },
  { value: 'High', label: 'High', hint: 'Safety or class outage' },
];

const QUICK_LOCATIONS = [
  'Academic Building 1',
  'Computer Lab',
  'Central Library',
  'Campus Grounds',
] as const;

const ISSUE_PRESETS: Record<
  ComplaintCategory,
  Array<{ label: string; title: string; description: string; priority: ComplaintPriority }>
> = {
  IT: [
    {
      label: 'Wi-Fi Disconnected',
      title: 'Campus Wi-Fi signal dropping repeatedly',
      description:
        'Campus Wi-Fi disconnects every few minutes in this room, preventing students from accessing coursework and online exams.',
      priority: 'High',
    },
    {
      label: 'Projector No Signal',
      title: 'Classroom projector displays no HDMI signal',
      description:
        'The ceiling projector powers on but fails to detect laptop HDMI/VGA input during scheduled lectures.',
      priority: 'Medium',
    },
    {
      label: 'Lab PC Fault',
      title: 'Workstation PC fails to boot in lab',
      description:
        'One of the lab computers shows a boot/network error and cannot be used for practical lab sessions.',
      priority: 'Medium',
    },
  ],
  Electrical: [
    {
      label: 'AC / Fan Not Working',
      title: 'Cooling fan or AC unit not turning on',
      description:
        'The ceiling fan or air conditioning unit in this room is unresponsive even when the main breaker is on.',
      priority: 'Medium',
    },
    {
      label: 'Power Socket Dead',
      title: 'Wall power outlets have no supply',
      description:
        'Multiple power sockets along the wall are dead, leaving lab equipment and laptops without power.',
      priority: 'Medium',
    },
    {
      label: 'Flickering Lights',
      title: 'Tube lights flickering and sparking',
      description:
        'Overhead lighting is flickering continuously with a faint buzzing sound and needs electrical inspection.',
      priority: 'High',
    },
  ],
  Plumbing: [
    {
      label: 'Water Tap Leak',
      title: 'Leaking washroom tap wasting water',
      description:
        'A washroom tap will not shut off completely, causing continuous water leakage onto the floor.',
      priority: 'Medium',
    },
    {
      label: 'Clogged Drain',
      title: 'Blocked sink or floor drain backing up',
      description:
        'Water is pooling around the drain and not clearing properly, creating a hygiene hazard.',
      priority: 'High',
    },
    {
      label: 'Drinking Water',
      title: 'Drinking water dispenser not working',
      description:
        'The corridor water filter/dispenser has no water flow or requires filter maintenance.',
      priority: 'Medium',
    },
  ],
  Cleanliness: [
    {
      label: 'Overflowing Bins',
      title: 'Waste bins overflowing in corridor',
      description:
        'Trash bins near the staircase/corridor are full and need immediate clearing and sanitization.',
      priority: 'Low',
    },
    {
      label: 'Classroom Cleaning',
      title: 'Classroom floor and desks need cleaning',
      description:
        'Dust and debris have accumulated in the classroom prior to morning lectures.',
      priority: 'Low',
    },
    {
      label: 'Washroom Hygiene',
      title: 'Washroom requires urgent cleaning',
      description:
        'The shared student washroom needs mopping, restocking, and odor control.',
      priority: 'Medium',
    },
  ],
  Classrooms: [
    {
      label: 'Broken Desk / Chair',
      title: 'Damaged student desks or chairs',
      description:
        'Several desks or chairs have loose bolts or broken frames and are unsafe for students to use.',
      priority: 'Medium',
    },
    {
      label: 'Whiteboard / Marker',
      title: 'Whiteboard surface worn or loose',
      description:
        'The classroom whiteboard mount is loose or heavily stained, making lecture notes hard to read.',
      priority: 'Low',
    },
    {
      label: 'Door / Lock Issue',
      title: 'Classroom door latch or lock jammed',
      description:
        'The classroom door latch does not close or unlock smoothly, delaying class entry.',
      priority: 'Medium',
    },
  ],
  Safety: [
    {
      label: 'Dark Stairwell',
      title: 'Corridor or stairwell emergency light out',
      description:
        'Lighting in the stairwell/walkway is completely out, creating a slip and visibility hazard after dusk.',
      priority: 'High',
    },
    {
      label: 'Exposed Wiring',
      title: 'Exposed electrical wire or loose cover',
      description:
        'An open junction box or exposed wire was spotted and requires urgent safety isolation.',
      priority: 'High',
    },
    {
      label: 'Gate / Access Issue',
      title: 'Campus gate or safety railing damaged',
      description:
        'A walkway railing or access gate hinge is loose and poses a safety risk to pedestrians.',
      priority: 'High',
    },
  ],
};

export function SubmitComplaintView() {
  const router = useRouter();
  const { user, categories, submitComplaint, activeProviderId } =
    useCampusData();
  const [attachments, setAttachments] = useState<ComplaintAttachment[]>([]);
  const [draftRestored, setDraftRestored] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateComplaintFormValues>({
    resolver: zodResolver(createComplaintSchema),
    defaultValues: {
      title: '',
      category: 'IT',
      location: '',
      priority: 'Medium',
      description: '',
    },
  });

  const selectedCategory = useWatch({ control, name: 'category' });
  const selectedPriority = useWatch({ control, name: 'priority' });
  const watchedTitle = useWatch({ control, name: 'title' }) ?? '';
  const watchedDescription = useWatch({ control, name: 'description' }) ?? '';
  const watchedLocation = useWatch({ control, name: 'location' }) ?? '';

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('complaint-draft-v1');
      if (!raw) return;
      const draft = JSON.parse(raw) as Record<string, string>;
      let restored = false;
      for (const field of ['title', 'location', 'description'] as const) {
        if (draft[field]) {
          setValue(field, draft[field], { shouldValidate: true });
          restored = true;
        }
      }
      if (draft.category) setValue('category', draft.category as never, { shouldValidate: true });
      if (draft.priority) setValue('priority', draft.priority as never, { shouldValidate: true });
      if (restored) setDraftRestored(true);
    } catch {
      // ignore malformed draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      if (watchedTitle.trim() || watchedLocation.trim() || watchedDescription.trim()) {
        sessionStorage.setItem(
          'complaint-draft-v1',
          JSON.stringify({
            title: watchedTitle,
            location: watchedLocation,
            description: watchedDescription,
            category: selectedCategory,
            priority: selectedPriority,
          })
        );
      } else {
        sessionStorage.removeItem('complaint-draft-v1');
      }
    } catch {
      // ignore storage quota errors
    }
  }, [watchedTitle, watchedLocation, watchedDescription, selectedCategory, selectedPriority]);

  const activePresets = ISSUE_PRESETS[selectedCategory] ?? [];
  const activeEmails = user ? resolveNotificationEmails(user) : [];

  const applyPreset = (preset: (typeof activePresets)[number]) => {
    if (
      (watchedTitle.trim() || watchedDescription.trim()) &&
      !window.confirm(
        'Replace your current title and description with this template?'
      )
    ) {
      return;
    }
    setValue('title', preset.title, { shouldValidate: true });
    setValue('description', preset.description, { shouldValidate: true });
    setValue('priority', preset.priority, { shouldValidate: true });
  };

  const applyQuickLocation = (loc: string) => {
    const current = getValues('location').trim();
    const next = current && !current.startsWith(loc) ? `${loc}, ${current}` : `${loc}, Room `;
    setValue('location', next, { shouldValidate: true });
  };

  const onSubmit = async (values: CreateComplaintFormValues) => {
    try {
      const readyAttachments = attachments.flatMap((att) =>
        att.dataUrl
          ? [
              {
                id: att.id,
                name: att.name,
                mimeType: att.mimeType,
                sizeKb: att.sizeKb,
                width: att.width,
                height: att.height,
                dataUrl: att.dataUrl,
              },
            ]
          : []
      );
      const created = await submitComplaint({
        ...values,
        attachments:
          readyAttachments.length > 0 ? readyAttachments : undefined,
      });
      try {
        sessionStorage.removeItem('complaint-draft-v1');
      } catch {
        // ignore
      }
      const emailSummary = (
        created as typeof created & {
          emailSummary?: { sent: number; failed: number; skipped: number };
        }
      ).emailSummary;
      if (activeProviderId === 'http' && emailSummary && emailSummary.failed > 0) {
        toast.error(
          `Complaint logged (${created.referenceCode}), but the confirmation email failed for ${emailSummary.failed} recipient(s). Your ticket is saved — staff can see delivery status in the audit panel.`
        );
      } else {
        toast.success(
          activeProviderId === 'http'
            ? `Complaint logged (${created.referenceCode}). Confirmation email sent to ${user?.email ?? 'your inbox'} — check Spam if it does not appear.`
            : `Complaint logged (${created.referenceCode})`
        );
      }
      router.push('/complaints');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Unable to submit your complaint right now.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
          Student Service Desk
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Submit a Campus Complaint
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Choose a category, optionally pick a quick template, and attach up to
          3 photos so maintenance technicians can resolve it on the first visit.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-6 rounded-2xl border border-border bg-surface p-4 sm:p-6"
        >
          {draftRestored && (
            <p className="rounded-lg border border-border bg-surface-muted/50 px-3.5 py-2.5 text-xs text-muted-foreground">
              Draft restored from your previous visit. It clears automatically
              after a successful submit.
            </p>
          )}

          {/* Category Selection */}
          <div className="space-y-2.5">
            <Label>1. Service Category</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
              {categories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setValue('category', cat.id as ComplaintCategory, {
                        shouldValidate: true,
                      })
                    }
                    className={cn(
                      'rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-brand bg-brand-soft/35 text-foreground'
                        : 'border-border bg-surface hover:bg-surface-muted'
                    )}
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {cat.name}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {cat.department}
                    </p>
                  </button>
                );
              })}
            </div>
            {errors.category && (
              <p className="text-xs text-danger">{errors.category.message}</p>
            )}
          </div>

          {/* Optional 1-Click Issue Presets */}
          {activePresets.length > 0 && (
            <div className="space-y-2 rounded-xl border border-border bg-surface-muted/40 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>Quick templates for {selectedCategory} (optional):</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {activePresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand/50 hover:bg-brand-soft/25"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Title & Location */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="complaint-title">2. Issue Title</Label>
                <span className="font-mono-tabular text-[11px] text-muted-foreground">
                  {watchedTitle.trim().length}/120
                </span>
              </div>
              <Input
                id="complaint-title"
                placeholder="e.g. Projector flickering in Lab 302"
                aria-invalid={Boolean(errors.title)}
aria-describedby={errors.title ? 'complaint-title-error' : undefined}
                {...register('title')}
              />
              {errors.title && (
                <p id="complaint-title-error" className="text-xs text-danger">{errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="complaint-location">3. Building &amp; Room</Label>
              <Input
                id="complaint-location"
                placeholder="e.g. Academic Building 1, Floor 3, Lab 302"
                aria-invalid={Boolean(errors.location)}
aria-describedby={errors.location ? 'complaint-location-error' : undefined}
                {...register('location')}
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => applyQuickLocation(loc)}
                    className="rounded-md border border-border bg-surface-muted/60 px-2 py-1 min-h-6 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    + {loc}
                  </button>
                ))}
              </div>
              {errors.location && (
                <p id="complaint-location-error" className="text-xs text-danger">{errors.location.message}</p>
              )}
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-2.5">
            <Label>4. Urgency Level</Label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {PRIORITIES.map((item) => {
                const active = selectedPriority === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setValue('priority', item.value, { shouldValidate: true })
                    }
                    className={cn(
                      'rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-brand bg-brand-soft/35'
                        : 'border-border bg-surface hover:bg-surface-muted'
                    )}
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground">{item.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="complaint-description">
                5. Detailed Description
              </Label>
              <span
                className={cn(
                  'font-mono-tabular text-[11px]',
                  watchedDescription.trim().length >= 15
                    ? 'text-[var(--status-resolved)]'
                    : 'text-muted-foreground'
                )}
              >
                {watchedDescription.trim().length}/1500 (min 15)
              </span>
            </div>
            <Textarea
              id="complaint-description"
              rows={4}
              placeholder="Explain what happened, when you noticed it, and whether classes or equipment are affected..."
              aria-invalid={Boolean(errors.description)}
aria-describedby={errors.description ? 'complaint-description-error' : undefined}
              {...register('description')}
            />
            {errors.description && (
              <p id="complaint-description-error" className="text-xs text-danger">
                {errors.description.message}
              </p>
            )}
          </div>

          {/* Multi-Image Attachment Uploader */}
          <AttachmentUploader
            attachments={attachments}
            onChange={setAttachments}
            disabled={isSubmitting}
          />

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const dirty =
                  watchedTitle.trim() ||
                  watchedLocation.trim() ||
                  watchedDescription.trim();
                if (
                  dirty &&
                  !window.confirm(
                    'Discard this complaint draft? Your typed text will be lost.'
                  )
                ) {
                  return;
                }
                try {
                  sessionStorage.removeItem('complaint-draft-v1');
                } catch {
                  // ignore
                }
                router.push('/complaints');
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSubmitting ? 'Submitting...' : 'Submit Campus Complaint'}
              </span>
            </Button>
          </div>
        </form>

        {/* Right-Hand Guidance Column */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-sm font-semibold text-foreground">
              What happens after submission
            </h2>
            <ul className="mt-4 space-y-3.5 text-xs leading-relaxed text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <span>
                  Your ticket gets a unique{' '}
                  <strong className="text-foreground">RMU reference code</strong>,
                  a confirmation email, and appears immediately in My
                  Complaints.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <span>
                  Campus Operations assigns the matching department technician
                  who posts progress notes as repairs proceed.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <span>
                  After repairs finish, you confirm resolution or reopen the
                  ticket so nothing closes prematurely.
                </span>
              </li>
            </ul>
          </div>

          {activeEmails.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Mail className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Email Updates Destination</span>
              </div>
              <p className="mt-2 break-all font-medium text-foreground">
                {activeEmails.join(', ')}
              </p>
              <Link
                href="/account"
                className="mt-2 inline-block font-medium text-brand underline-offset-4 hover:underline"
              >
                Switch to university email in Profile
              </Link>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-surface-muted/50 p-5 text-xs leading-relaxed text-muted-foreground">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Info className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Tips for faster resolution</span>
            </div>
            <p className="mt-2">
              Include exact room or lab numbers and a clear photo of the fault
              (error screen, broken fixture, or water leak). High-priority
              safety reports are triaged first.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
