'use client';

import React, { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type {
  CategoryBreakdownItem,
  ComplaintCategory,
} from '@/lib/domain/types';
import { cn } from '@/lib/utils';

interface CategoryDonutChartProps {
  items: CategoryBreakdownItem[];
  total: number;
  onSelectCategory?: (category: ComplaintCategory) => void;
}

interface TooltipPayloadItem {
  payload: CategoryBreakdownItem;
}

function CustomChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 shadow-lg">
      <p className="text-xs font-semibold text-foreground">{item.category}</p>
      <p className="mt-0.5 font-mono-tabular text-xs text-muted-foreground">
        {item.count} {item.count === 1 ? 'ticket' : 'tickets'} ({item.percentage}%)
      </p>
    </div>
  );
}

export function CategoryDonutChart({
  items,
  total,
  onSelectCategory,
}: CategoryDonutChartProps) {
  const activeSlices = items.filter((item) => item.count > 0);
  const [hoveredCategory, setHoveredCategory] =
    useState<ComplaintCategory | null>(null);

  const focusedItem = hoveredCategory
    ? activeSlices.find((item) => item.category === hoveredCategory) ?? null
    : null;

  return (
    <section
      aria-label="Category breakdown"
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Category Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Share of tickets by campus service unit
          </p>
        </div>
        {total > 0 && (
          <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-muted-foreground">
            {activeSlices.length} active
          </span>
        )}
      </div>

      {total === 0 || activeSlices.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted-foreground">
          No category data in your current scope yet.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-[120px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[164px_minmax(0,1fr)] sm:gap-5 lg:grid-cols-1">
          <div
            aria-hidden="true"
            className="relative h-32 w-32 shrink-0 sm:h-40 sm:w-40 lg:mx-auto lg:h-44 lg:w-44"
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={120}>
              <PieChart>
                <Pie
                  data={activeSlices}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius="64%"
                  outerRadius="90%"
                  paddingAngle={2}
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                  isAnimationActive={false}
                  onMouseLeave={() => setHoveredCategory(null)}
                >
                  {activeSlices.map((entry) => {
                    const dimmed =
                      hoveredCategory !== null &&
                      hoveredCategory !== entry.category;
                    return (
                      <Cell
                        key={entry.category}
                        fill={entry.color}
                        fillOpacity={dimmed ? 0.35 : 1}
                        className={cn(
                          'transition-opacity duration-150 outline-none',
                          onSelectCategory && 'cursor-pointer'
                        )}
                        onMouseEnter={() => setHoveredCategory(entry.category)}
                        onClick={() => onSelectCategory?.(entry.category)}
                      />
                    );
                  })}
                </Pie>
                <Tooltip content={<CustomChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
              <span className="font-mono-tabular text-xl font-semibold text-foreground sm:text-2xl">
                {focusedItem ? focusedItem.count : total}
              </span>
              <span className="max-w-[72px] truncate text-[10px] text-muted-foreground sm:max-w-[96px] sm:text-[11px]">
                {focusedItem ? focusedItem.category : 'Total'}
              </span>
            </div>
          </div>

          <ul className="space-y-2.5" aria-label="Category distribution list">
            {activeSlices.map((item) => {
              const isHighlighted = hoveredCategory === item.category;
              const rowContent = (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-foreground">
                        {item.category}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono-tabular">
                      <span className="font-semibold text-foreground">
                        {item.count}
                      </span>
                      <span className="w-9 text-right text-muted-foreground">
                        {item.percentage}%
                      </span>
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.max(item.percentage, 3)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </>
              );

              if (onSelectCategory) {
                return (
                  <li key={item.category}>
                    <button
                      type="button"
                      aria-label={`Filter tickets by ${item.category} — ${item.count} ${item.count === 1 ? 'ticket' : 'tickets'} (${item.percentage}%)`}
                      onClick={() => onSelectCategory(item.category)}
                      onMouseEnter={() => setHoveredCategory(item.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      onFocus={() => setHoveredCategory(item.category)}
                      onBlur={() => setHoveredCategory(null)}
                      className={cn(
                        'w-full rounded-lg px-2 py-1.5 text-left transition-colors',
                        isHighlighted
                          ? 'bg-surface-muted'
                          : 'hover:bg-surface-muted/60'
                      )}
                    >
                      {rowContent}
                    </button>
                  </li>
                );
              }

              return (
                <li
                  key={item.category}
                  onMouseEnter={() => setHoveredCategory(item.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className={cn(
                    'rounded-lg px-2 py-1.5 transition-colors',
                    isHighlighted && 'bg-surface-muted/70'
                  )}
                >
                  {rowContent}
                </li>
              );
            })}
          </ul>
          {onSelectCategory && (
            <p className="mt-3 text-[11px] text-muted-foreground">
              Select a category to filter your ticket list.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
