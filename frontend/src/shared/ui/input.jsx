import { Input as InputPrimitive } from '@base-ui/react/input';
import { cn } from 'cn';

export const FIELD =
  'w-full min-w-0 rounded-xl border border-line bg-card px-3.5 text-[15px] text-ink transition-colors outline-none placeholder:text-ink-soft/70 hover:border-[color-mix(in_oklab,var(--line),var(--ink)_18%)] focus-visible:border-grape focus-visible:ring-4 focus-visible:ring-grape/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-coral-ink aria-invalid:ring-4 aria-invalid:ring-coral/20';

/** @param {import('react').ComponentProps<typeof InputPrimitive>} props */
export function Input({ className, type = 'text', ...props }) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(FIELD, 'h-11', className)}
      {...props}
    />
  );
}
