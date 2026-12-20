'use client';

import React from 'react';
import { Search, X } from 'lucide-react';
import { CAMPUS_CATEGORIES } from '@/lib/domain/complaints';
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ComplaintFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  category: ComplaintCategory | 'All';
  onCategoryChange: (value: ComplaintCategory | 'All') => void;
  status: ComplaintStatus | 'All';
  onStatusChange: (value: ComplaintStatus | 'All') => void;
  priority: ComplaintPriority | 'All';
  onPriorityChange: (value: ComplaintPriority | 'All') => void;
  assignment?: 'All' | 'Assigned' | 'Unassigned';
  onAssignmentChange?: (value: 'All' | 'Assigned' | 'Unassigned') => void;
  showAssignmentFilter?: boolean;
  onReset: () => void;
  hasActiveFilters: boolean;
}

export function ComplaintFilterBar({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  status,
  onStatusChange,
  priority,
  onPriorityChange,
  assignment = 'All',
  onAssignmentChange,
  showAssignmentFilter = false,
  onReset,
  hasActiveFilters,
}: ComplaintFilterBarProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-border bg-surface p-3.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:p-4">
      <div className="relative col-span-2 sm:min-w-[220px] sm:flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search reference, title, location, or staff..."
          aria-label="Search complaints"
          className="pl-9"
        />
      </div>

      <Select
        value={category}
        onValueChange={(v) => onCategoryChange(v as ComplaintCategory | 'All')}
      >
        <SelectTrigger className="w-full sm:w-[145px]" aria-label="Filter by category">
          <SelectValue placeholder="Category" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="All">All Categories</SelectItem>
          {CAMPUS_CATEGORIES.map((cat) => (
            <SelectItem key={cat.id} value={cat.id}>
              {cat.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={status}
        onValueChange={(v) => onStatusChange(v as ComplaintStatus | 'All')}
      >
        <SelectTrigger className="w-full sm:w-[140px]" aria-label="Filter by status">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="All">All Statuses</SelectItem>
          <SelectItem value="Pending">Pending</SelectItem>
          <SelectItem value="In Progress">In Progress</SelectItem>
          <SelectItem value="Awaiting Verification">
            Awaiting Verification
          </SelectItem>
          <SelectItem value="Reopened">Reopened</SelectItem>
          <SelectItem value="Resolved">Resolved</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={priority}
        onValueChange={(v) => onPriorityChange(v as ComplaintPriority | 'All')}
      >
        <SelectTrigger className="w-full sm:w-[135px]" aria-label="Filter by priority">
          <SelectValue placeholder="Priority" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="All">All Priorities</SelectItem>
          <SelectItem value="High">High</SelectItem>
          <SelectItem value="Medium">Medium</SelectItem>
          <SelectItem value="Low">Low</SelectItem>
        </SelectContent>
      </Select>

      {showAssignmentFilter && onAssignmentChange && (
        <Select
          value={assignment}
          onValueChange={(v) =>
            onAssignmentChange(v as 'All' | 'Assigned' | 'Unassigned')
          }
        >
          <SelectTrigger className="w-full sm:w-[145px]" aria-label="Filter by assignment">
            <SelectValue placeholder="Assignment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Assignments</SelectItem>
            <SelectItem value="Assigned">Assigned</SelectItem>
            <SelectItem value="Unassigned">Unassigned</SelectItem>
          </SelectContent>
        </Select>
      )}

      {hasActiveFilters && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          className="col-span-2 justify-self-start sm:col-span-1"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </Button>
      )}
    </div>
  );
}
