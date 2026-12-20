import type { CategoryDefinition, ComplaintCategory } from './types';

export const CAMPUS_CATEGORIES: readonly CategoryDefinition[] = [
  {
    id: 'IT',
    name: 'IT',
    description: 'Campus Wi-Fi, computer labs, projectors, and network outlets',
    department: 'Campus IT Support',
  },
  {
    id: 'Electrical',
    name: 'Electrical',
    description: 'Lighting, power sockets, fans, AC units, and generator backup',
    department: 'Electrical Maintenance',
  },
  {
    id: 'Plumbing',
    name: 'Plumbing',
    description: 'Restrooms, drinking water stations, drainage, and water leaks',
    department: 'Facilities & Waterworks',
  },
  {
    id: 'Cleanliness',
    name: 'Cleanliness',
    description: 'Corridors, classrooms, waste bins, and campus grounds upkeep',
    department: 'Housekeeping Services',
  },
  {
    id: 'Classrooms',
    name: 'Classrooms',
    description: 'Seating, whiteboards, podiums, doors, and acoustic fittings',
    department: 'Academic Infrastructure',
  },
  {
    id: 'Safety',
    name: 'Safety',
    description: 'Emergency lighting, fire equipment, walkways, and access gates',
    department: 'Campus Security & Safety',
  },
] as const;

export const CATEGORY_COLORS: Record<ComplaintCategory, string> = {
  IT: '#F87941',
  Electrical: '#F9B095',
  Plumbing: '#2E7D6B',
  Cleanliness: '#4F6D7A',
  Classrooms: '#D97706',
  Safety: '#C0392B',
};

export function getDepartmentForCategory(category: ComplaintCategory): string {
  return (
    CAMPUS_CATEGORIES.find((item) => item.id === category)?.department ??
    'Campus Operations'
  );
}
