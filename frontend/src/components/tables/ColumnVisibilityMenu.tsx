import { useEffect, useRef, useState } from 'react';
import { Columns3 } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ColumnDef {
  key: string;
  label: string;
  alwaysVisible?: boolean;
}

interface ColumnVisibilityMenuProps {
  columns: ColumnDef[];
  visibleColumns: Record<string, boolean>;
  onToggle: (key: string) => void;
}

export function ColumnVisibilityMenu({
  columns,
  visibleColumns,
  onToggle,
}: ColumnVisibilityMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Columns3 className="h-3.5 w-3.5" />}
        onClick={() => setOpen((p) => !p)}
      >
        Columns
      </Button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-lg shadow-slate-900/5">
          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Visible Columns
          </p>
          <div className="mt-1 space-y-0.5 max-h-64 overflow-y-auto">
            {columns.map((col) => {
              const checked = col.alwaysVisible || visibleColumns[col.key] !== false;
              return (
                <label
                  key={col.key}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                    col.alwaysVisible ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={col.alwaysVisible}
                    onChange={() => !col.alwaysVisible && onToggle(col.key)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>{col.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
