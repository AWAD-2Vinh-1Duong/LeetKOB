import { useMutation } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApi, useSession } from '@/features/auth/context/session-context.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Page, PageTitle } from '@/shared/components/Page.jsx';
import { useUnsavedWarning } from '@/shared/hooks/use-unsaved-warning.js';
import { rememberLab } from '@/shared/lib/recent.js';
import { Button } from '@/shared/ui/button.jsx';
import { Input } from '@/shared/ui/input.jsx';
import { Textarea } from '@/shared/ui/textarea.jsx';
import { createLab } from '../api/labs.api.js';
import { Field, Section } from '../components/FormSection.jsx';

/** @typedef {{ key: number, input: string, expectedOutput: string }} TestRow */
/** @typedef {{ key: number, text: string, deduction: string }} RuleRow */

let nextKey = 1;
const newTest = () => ({ key: nextKey++, input: '', expectedOutput: '' });
const newRule = () => ({ key: nextKey++, text: '', deduction: '' });

export function CreateLabPage() {
  const api = useApi();
  const { session } = useSession();
  const navigate = useNavigate();
  const [tests, setTests] = useState(/** @type {TestRow[]} */ ([newTest()]));
  const [rules, setRules] = useState(/** @type {RuleRow[]} */ ([newRule()]));

  const [dirty, setDirty] = useState(false);
  const mutation = useMutation({
    /** @param {import('../api/labs.api.js').NewLab} lab */
    mutationFn: (lab) => createLab(api, lab),
    onSuccess: (lab) => {
      if (session) rememberLab(localStorage, session.userId, lab);
      navigate(`/labs/${encodeURIComponent(lab.id)}`);
    },
  });

  useUnsavedWarning(dirty && !mutation.isSuccess);

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const deadline = new Date(String(form.get('deadline') ?? ''));
    mutation.mutate({
      classId: String(form.get('classId') ?? '').trim(),
      title: String(form.get('title') ?? '').trim(),
      statement: String(form.get('statement') ?? ''),
      deadline: Number.isNaN(deadline.getTime()) ? '' : deadline.toISOString(),
      tests: tests.map(({ input, expectedOutput }) => ({
        input,
        expectedOutput,
      })),
      constraints: rules
        .filter((r) => r.text.trim())
        .map((r) => ({ text: r.text.trim(), deduction: Number(r.deduction) })),
    });
  }

  /**
   * @template {{ key: number }} T
   * @param {(rows: (prev: T[]) => T[]) => void} set
   * @param {number} key
   * @param {Partial<T>} patch
   */
  const update = (set, key, patch) =>
    set((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  return (
    <Page className="max-w-4xl">
      <PageTitle eyebrow="New lab" title="Set up a lab" />
      <form
        onSubmit={onSubmit}
        onChange={() => setDirty(true)}
        className="flex flex-col gap-10"
      >
        <Section title="Basics">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Class code"
              htmlFor="classId"
              hint="A class you teach, for example class-a."
            >
              <Input id="classId" name="classId" required autoComplete="off" />
            </Field>
            <Field
              label="Deadline"
              htmlFor="deadline"
              hint="In your local time. You can publish marks only after it has passed."
            >
              <Input
                id="deadline"
                name="deadline"
                type="datetime-local"
                required
              />
            </Field>
          </div>
          <Field label="Title" htmlFor="title">
            <Input
              id="title"
              name="title"
              maxLength={200}
              required
              placeholder="Sorting: merge sort"
            />
          </Field>
          <Field
            label="Statement"
            htmlFor="statement"
            hint="What students read before they code."
          >
            <Textarea
              id="statement"
              name="statement"
              maxLength={20000}
              required
              className="min-h-48"
            />
          </Field>
        </Section>

        <Section
          title="Tests"
          description="Students never see these. A submission is Accepted when it prints the expected output for every input."
        >
          <ol className="flex flex-col gap-4">
            {tests.map((test, index) => (
              <li
                key={test.key}
                className="rounded-2xl border border-line bg-card p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold">
                    Test {index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={tests.length === 1}
                    onClick={() =>
                      setTests((rows) => rows.filter((r) => r.key !== test.key))
                    }
                  >
                    <Trash2 aria-hidden="true" /> Remove
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Input" htmlFor={`in-${test.key}`}>
                    <Textarea
                      id={`in-${test.key}`}
                      value={test.input}
                      onChange={(e) =>
                        update(setTests, test.key, { input: e.target.value })
                      }
                      className="font-mono text-[13px]"
                      spellCheck={false}
                    />
                  </Field>
                  <Field label="Expected output" htmlFor={`out-${test.key}`}>
                    <Textarea
                      id={`out-${test.key}`}
                      value={test.expectedOutput}
                      onChange={(e) =>
                        update(setTests, test.key, {
                          expectedOutput: e.target.value,
                        })
                      }
                      className="font-mono text-[13px]"
                      spellCheck={false}
                    />
                  </Field>
                </div>
              </li>
            ))}
          </ol>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => setTests((r) => [...r, newTest()])}
            disabled={tests.length >= 200}
          >
            <Plus aria-hidden="true" /> Add a test
          </Button>
        </Section>

        <Section
          title="Rules"
          description="What an Accepted solution must still respect, and the marks it costs. You set the deduction; the checker never does."
        >
          <ul className="flex flex-col gap-3">
            {rules.map((rule) => (
              <li
                key={rule.key}
                className="grid items-end gap-3 sm:grid-cols-[1fr_7rem_auto]"
              >
                <Field label="Rule" htmlFor={`rule-${rule.key}`}>
                  <Input
                    id={`rule-${rule.key}`}
                    value={rule.text}
                    maxLength={500}
                    onChange={(e) =>
                      update(setRules, rule.key, { text: e.target.value })
                    }
                    placeholder="Implement merge sort yourself; do not call std::sort"
                  />
                </Field>
                <Field label="Deduction" htmlFor={`ded-${rule.key}`}>
                  <Input
                    id={`ded-${rule.key}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step="any"
                    value={rule.deduction}
                    required={Boolean(rule.text.trim())}
                    onChange={(e) =>
                      update(setRules, rule.key, { deduction: e.target.value })
                    }
                  />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove rule"
                  onClick={() =>
                    setRules((rows) => rows.filter((r) => r.key !== rule.key))
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => setRules((r) => [...r, newRule()])}
            disabled={rules.length >= 20}
          >
            <Plus aria-hidden="true" /> Add a rule
          </Button>
        </Section>

        {mutation.isError && <ProblemNotice error={mutation.error} />}
        <div className="flex items-center gap-4 border-t border-line pt-6">
          <Button type="submit" size="lg" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating…' : 'Create lab'}
          </Button>
          <p className="text-sm text-ink-soft">
            Students in the class can open it right away.
          </p>
        </div>
      </form>
    </Page>
  );
}
