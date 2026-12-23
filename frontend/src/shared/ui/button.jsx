import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cn } from 'cn';
import { buttonVariants } from './button-variants.js';

/**
 * @typedef {import('class-variance-authority').VariantProps<typeof buttonVariants>} ButtonVariants
 * @param {import('react').ComponentProps<typeof ButtonPrimitive> & ButtonVariants} props
 */
export function Button({ className, variant, size, ...props }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
