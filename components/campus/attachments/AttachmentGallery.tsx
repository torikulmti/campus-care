'use client';

import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { ComplaintAttachment } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';

interface AttachmentGalleryProps {
  attachments: ComplaintAttachment[];
}

export function AttachmentGallery({ attachments }: AttachmentGalleryProps) {
  const [selected, setSelected] = useState<ComplaintAttachment | null>(null);

  if (attachments.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Photo Evidence ({attachments.length})
        </p>
        <span className="text-xs text-muted-foreground">Click to enlarge</span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {attachments.map((att) => {
          const src = att.url ?? att.dataUrl;
          if (!src) return null;
          return (
          <button
            key={att.id}
            type="button"
            onClick={() => setSelected(att)}
            className="group relative overflow-hidden rounded-xl border border-border bg-surface text-left transition-colors hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={att.name}
              className="h-32 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {att.name}
                </p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {att.sizeKb} KB
                </p>
              </div>
              <Maximize2
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-brand"
                aria-hidden="true"
              />
            </div>
          </button>
          );
        })}
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Full size preview: ${selected.name}`}
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {selected.name}
                </p>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {selected.sizeKb} KB
                  {selected.width && selected.height
                    ? ` · ${selected.width}×${selected.height}`
                    : ''}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close image preview"
                onClick={() => setSelected(null)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selected.url ?? selected.dataUrl}
              alt={selected.name}
              className="max-h-[75vh] w-auto max-w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
