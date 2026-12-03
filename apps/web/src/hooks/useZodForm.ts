'use client';

import { useCallback, useState, type ChangeEvent, type FormEvent } from 'react';
import type { z } from 'zod';
import { ApiClientError } from '@/lib/api/client';

type FormValues = Record<string, string | boolean>;
type FieldErrors<T> = Partial<Record<keyof T, string>>;

export type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error';

export function useZodForm<TValues extends FormValues, TOutput>(
  schema: z.ZodType<TOutput>,
  initialValues: TValues,
  onValid: (values: TOutput) => Promise<void>,
  options: { resetOnSuccess?: boolean } = {},
) {
  const { resetOnSuccess = false } = options;
  const [values, setValues] = useState<TValues>(initialValues);
  const [errors, setErrors] = useState<FieldErrors<TValues>>({});
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [formError, setFormError] = useState<string | null>(null);

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { name, type, checked, value } = event.target;
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setFormError(null);
      const result = schema.safeParse(values);
      if (!result.success) {
        const nextErrors: FieldErrors<TValues> = {};
        for (const issue of result.error.issues) {
          const key = issue.path[0];
          if (typeof key === 'string' && key in values && nextErrors[key as keyof TValues] === undefined) {
            nextErrors[key as keyof TValues] = issue.message;
          }
        }
        setErrors(nextErrors);
        setStatus('idle');
        return;
      }
      setStatus('submitting');
      try {
        await onValid(result.data);
        if (resetOnSuccess) {
          setValues(initialValues);
          setErrors({});
        }
        setStatus('success');
      } catch (error) {
        const serverFields = error instanceof ApiClientError ? (error.fields ?? {}) : {};
        const matched: FieldErrors<TValues> = {};
        for (const [key, message] of Object.entries(serverFields)) {
          if (key in values) {
            matched[key as keyof TValues] = message;
          }
        }
        setErrors(matched);
        setFormError(
          Object.keys(matched).length > 0
            ? null
            : error instanceof Error
              ? error.message
              : 'Something went wrong. Please try again.',
        );
        setStatus('error');
      }
    },
    [schema, values, onValid, resetOnSuccess, initialValues],
  );

  const reset = useCallback((next: TValues) => {
    setValues(next);
    setErrors({});
    setFormError(null);
  }, []);

  return { values, errors, status, formError, handleChange, handleSubmit, reset };
}
