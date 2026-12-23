import { cn } from 'cn';

/** @param {import('react').ComponentProps<'label'>} props */
export function Label({ className, ...props }) {
  return (
    <label
      data-slot="label"
      className={cn('text-sm font-semibold text-ink', className)}
      {...props}
    />
  );
}
