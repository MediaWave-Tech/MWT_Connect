import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

interface SortableHeaderProps {
  label: string;
  field: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  onSort: (field: string) => void;
  align?: 'left' | 'right';
}

export function SortableHeader({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
  align = 'left',
}: SortableHeaderProps) {
  const isActive = sortBy === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-900 ${
        align === 'right' ? 'flex-row-reverse' : ''
      }`}
    >
      <span>{label}</span>
      {isActive ? (
        sortOrder === 'asc' ? (
          <ArrowUp className="h-3 w-3 text-emerald-700" />
        ) : (
          <ArrowDown className="h-3 w-3 text-emerald-700" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 text-slate-300" />
      )}
    </button>
  );
}
