import { cn } from 'cn';

const LOOK = {
  pending: { label: 'Appeal pending', tone: 'bg-lemon/40 text-lemon-ink' },
  accepted: { label: 'Appeal accepted', tone: 'bg-mint/25 text-mint-ink' },
  rejected: { label: 'Appeal rejected', tone: 'bg-coral/20 text-coral-ink' },
};

/** @param {{ status: import('../api/appeals.api.js').AppealStatus }} props */
export function AppealTag({ status }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap',
        LOOK[status].tone,
      )}
    >
      {LOOK[status].label}
    </span>
  );
}
