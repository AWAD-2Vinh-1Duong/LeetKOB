import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';
import { cn } from 'cn';

// Base UI alert dialog: focus is trapped, Escape closes, and focus returns to the trigger.

export const AlertDialog = AlertDialogPrimitive.Root;
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger;
export const AlertDialogClose = AlertDialogPrimitive.Close;

/** @param {import('react').ComponentProps<typeof AlertDialogPrimitive.Popup>} props */
export function AlertDialogContent({ className, children, ...props }) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] duration-150 data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0" />
      <AlertDialogPrimitive.Popup
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100svh-2rem)] overflow-y-auto overscroll-contain w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl border border-line bg-card p-6 text-ink shadow-[0_24px_60px_-20px_rgb(26_21_48/0.45)] duration-150 outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
          className,
        )}
        {...props}
      >
        {children}
      </AlertDialogPrimitive.Popup>
    </AlertDialogPrimitive.Portal>
  );
}

/** @param {import('react').ComponentProps<typeof AlertDialogPrimitive.Title>} props */
export function AlertDialogTitle({ className, ...props }) {
  return (
    <AlertDialogPrimitive.Title
      className={cn(
        'font-display text-2xl font-bold tracking-tight',
        className,
      )}
      {...props}
    />
  );
}

/** @param {import('react').ComponentProps<typeof AlertDialogPrimitive.Description>} props */
export function AlertDialogDescription({ className, ...props }) {
  return (
    <AlertDialogPrimitive.Description
      className={cn('text-[15px] leading-relaxed text-ink-soft', className)}
      {...props}
    />
  );
}
