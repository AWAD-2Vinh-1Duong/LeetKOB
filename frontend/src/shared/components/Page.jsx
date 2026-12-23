import { cn } from 'cn';

/**
 * The content column every page except the review queue uses.
 * @param {import('react').ComponentProps<'div'>} props
 */
export function Page({ className, ...props }) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10',
        className,
      )}
      {...props}
    />
  );
}

/**
 * @param {{ eyebrow?: import('react').ReactNode, title: import('react').ReactNode, children?: import('react').ReactNode }} props
 */
export function PageTitle({ eyebrow, title, children }) {
  return (
    <header className="mb-8 flex flex-col gap-3">
      {eyebrow && (
        <p className="text-sm font-medium text-ink-soft">{eyebrow}</p>
      )}
      <h1 className="font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-5xl">
        {title}
      </h1>
      {children}
    </header>
  );
}
