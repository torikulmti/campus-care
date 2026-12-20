'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { MAX_ATTACHMENTS_PER_COMPLAINT } from '@/lib/domain/schemas';
import type { ComplaintAttachment } from '@/lib/domain/types';
import { processEvidenceFiles } from '@/lib/utils/file-upload';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AttachmentUploaderProps {
  attachments: ComplaintAttachment[];
  onChange: (next: ComplaintAttachment[]) => void;
  disabled?: boolean;
}

export function AttachmentUploader({
  attachments,
  onChange,
  disabled = false,
}: AttachmentUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const processingRef = useRef(false);
  const attachmentsRef = useRef(attachments);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  const remaining = MAX_ATTACHMENTS_PER_COMPLAINT - attachments.length;

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0 || disabled || processingRef.current)
      return;
    processingRef.current = true;
    setErrors([]);
    setProcessing(true);
    try {
      const result = await processEvidenceFiles(
        files,
        attachmentsRef.current.length
      );
      if (result.accepted.length > 0) {
        onChange([...attachmentsRef.current, ...result.accepted]);
      }
      if (result.errors.length > 0) {
        setErrors(result.errors);
      }
    } finally {
      processingRef.current = false;
      setProcessing(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleRemove = (id: string) => {
    onChange(attachments.filter((item) => item.id !== id));
    setErrors([]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-foreground">
          Photo Evidence{' '}
          <span className="font-normal text-muted-foreground">(Optional)</span>
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {attachments.length} / {MAX_ATTACHMENTS_PER_COMPLAINT} attached
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && remaining > 0) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'rounded-xl border border-dashed p-5 transition-colors',
          dragging
            ? 'border-brand bg-brand-soft/25'
            : 'border-border bg-surface-muted/40',
          (disabled || remaining === 0) && 'opacity-70'
        )}
      >
        <input
          ref={inputRef}
          id="complaint-photo-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || processing || remaining === 0}
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
        />

        <div className="flex flex-col items-center justify-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-brand">
              {processing ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {processing
                  ? 'Verifying & optimizing image...'
                  : remaining > 0
                    ? 'Drop photos here or browse from device'
                    : 'Maximum 3 evidence photos attached'}
              </p>
              <p className="text-xs text-muted-foreground">
                JPEG, PNG, or WebP up to 5 MB each · Auto-verified & compressed
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || processing || remaining === 0}
            onClick={() => inputRef.current?.click()}
          >
            Choose Photo{remaining > 1 ? 's' : ''}
          </Button>
        </div>
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          className="space-y-1 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-xs text-danger"
        >
          {errors.map((err, errIndex) => (
            <div key={`${errIndex}-${err}`} className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {attachments.length > 0 && (
        <ul
          aria-label="Attached evidence photos"
          className="grid gap-3 sm:grid-cols-3"
        >
          {attachments.map((item) => (
            <li
              key={item.id}
              className="group relative overflow-hidden rounded-xl border border-border bg-surface"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url ?? item.dataUrl}
                alt={`Evidence preview: ${item.name}`}
                className="h-28 w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">
                    {item.name}
                  </p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    {item.sizeKb} KB
                    {item.width && item.height
                      ? ` · ${item.width}×${item.height}`
                      : ''}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => handleRemove(item.id)}
                  className="h-7 w-7 shrink-0 text-muted-foreground hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
