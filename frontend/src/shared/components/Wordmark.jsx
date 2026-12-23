import { cn } from 'cn';

/**
 * "LeeT" set plain, "KOB" with a lemon highlighter stroke: the product's own marker.
 * @param {{ className?: string }} props
 */
export function Wordmark({ className }) {
  return (
    <span
      translate="no"
      className={cn('font-display font-extrabold tracking-tight', className)}
    >
      LeeT
      <span className="marker marker-unsure ml-[0.12em] px-[0.04em] text-[#1a1530] [--marker-alpha:100%] [--marker-bleed:0.1em]">
        KOB
      </span>
    </span>
  );
}
