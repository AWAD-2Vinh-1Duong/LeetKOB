import { cn } from 'cn';
import { Check, CircleHelp, X } from 'lucide-react';

/** @typedef {'pass' | 'violation' | 'unsure'} Verdict */

const STYLE = {
  pass: {
    label: 'Pass',
    Icon: Check,
    swatch: 'bg-mint',
    text: 'text-mint-ink',
  },
  violation: {
    label: 'Violation',
    Icon: X,
    swatch: 'bg-coral',
    text: 'text-coral-ink',
  },
  unsure: {
    label: 'Unsure',
    Icon: CircleHelp,
    swatch: 'bg-lemon',
    text: 'text-lemon-ink',
  },
};

/**
 * A verdict always shows its word and an icon, never colour alone.
 * @param {{ verdict: Verdict, size?: 'sm' | 'md', className?: string }} props
 */
export function VerdictTag({ verdict, size = 'md', className }) {
  const { label, Icon, swatch, text } = STYLE[verdict];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-current/20 font-semibold',
        size === 'sm' ? 'h-6 pr-2.5 pl-1 text-xs' : 'h-7 pr-3 pl-1 text-sm',
        text,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid place-items-center rounded-full text-[#1a1530]',
          size === 'sm' ? 'size-4' : 'size-5',
          swatch,
        )}
      >
        <Icon className="size-3" strokeWidth={3} />
      </span>
      {label}
    </span>
  );
}
