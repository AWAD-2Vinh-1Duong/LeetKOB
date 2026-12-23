import { cn } from 'cn';

/** @param {import('react').ComponentProps<'div'>} props */
export function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-wash', className)}
      {...props}
    />
  );
}
