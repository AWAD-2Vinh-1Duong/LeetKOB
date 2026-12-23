import { cva } from 'class-variance-authority';

// Buttons have a small "lip" under them and press down when clicked: a tactile cue,
// kept to buttons so the rest of the interface stays flat.
const LIP =
  'shadow-[0_3px_0_0_var(--lip)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--lip)]';

export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,color] duration-150 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        default: `bg-grape text-grape-ink [--lip:color-mix(in_oklab,var(--grape),black_38%)] hover:bg-[color-mix(in_oklab,var(--grape),white_8%)] ${LIP}`,
        pass: `bg-mint text-[#063d2c] [--lip:color-mix(in_oklab,var(--mint),black_35%)] hover:bg-[color-mix(in_oklab,var(--mint),white_12%)] ${LIP}`,
        violation: `bg-coral text-[#3d0610] [--lip:color-mix(in_oklab,var(--coral),black_35%)] hover:bg-[color-mix(in_oklab,var(--coral),white_10%)] ${LIP}`,
        outline: `border border-line bg-card text-ink [--lip:var(--line)] hover:bg-wash ${LIP}`,
        ghost: 'text-ink hover:bg-wash',
        link: 'h-auto px-0 text-grape underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        default: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);
