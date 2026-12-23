import { cn } from 'cn';
import { FIELD } from './input.jsx';

/** @param {import('react').ComponentProps<'textarea'>} props */
export function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(FIELD, 'min-h-28 py-3 leading-relaxed', className)}
      {...props}
    />
  );
}
