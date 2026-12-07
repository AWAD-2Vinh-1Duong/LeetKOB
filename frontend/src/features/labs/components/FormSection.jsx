import { Label } from '@/shared/ui/label.jsx';

// Layout pieces of the create-lab form: a titled section and a labelled field.

/** @param {{ title: string, description?: string, children: import('react').ReactNode }} props */
export function Section({ title, description, children }) {
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {title}
        </h2>
        {description && (
          <p className="mt-1 max-w-2xl text-ink-soft">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

/** @param {{ label: string, htmlFor: string, hint?: string, children: import('react').ReactNode }} props */
export function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-sm text-ink-soft">{hint}</p>}
    </div>
  );
}
