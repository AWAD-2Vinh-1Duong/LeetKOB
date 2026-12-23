import { cn } from 'cn';

/** A key on the keyboard, shown next to the action it triggers. */
/** @param {import('react').ComponentProps<'kbd'>} props */
export function Kbd({ className, ...props }) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-current/25 bg-current/8 px-1 font-mono text-[11px] font-medium opacity-80 select-none',
        className,
      )}
      {...props}
    />
  );
}
