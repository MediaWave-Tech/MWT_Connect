import { FEE_PAYMENT_METHODS } from '../../validations/intern.schema';
import { Input } from './Input';

interface PaymentMethodFieldProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
}

/**
 * Editable received-method field with quick preset pills and free-text dynamic entry.
 */
export function PaymentMethodField({
  label = 'Received Method',
  value,
  onChange,
  error,
  required = false,
}: PaymentMethodFieldProps) {
  return (
    <div className="space-y-2">
      <Input
        label={label}
        placeholder="Type any method or select below (e.g. GPay, NEFT, Cash)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        required={required}
      />
      <div className="flex flex-wrap gap-1.5">
        {FEE_PAYMENT_METHODS.map((method) => {
          const isSelected = value.trim().toLowerCase() === method.toLowerCase();
          return (
            <button
              key={method}
              type="button"
              onClick={() => onChange(method)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {method}
            </button>
          );
        })}
      </div>
    </div>
  );
}
