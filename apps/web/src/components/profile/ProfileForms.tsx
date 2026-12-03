'use client';

import { KeyRound, Save, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useZodForm } from '@/hooks/useZodForm';
import { accountApi } from '@/lib/api/auth.api';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import {
  changePasswordSchema,
  changeUsernameSchema,
  deleteAccountSchema,
  type ChangePasswordInput,
  type ChangeUsernameInput,
  type DeleteAccountInput,
} from '@/shared/auth.schemas';
import type { UserDto } from '@/shared/user.types';

export function ChangeUsernameForm({ user }: { user: UserDto }) {
  const { notify } = useToast();
  const { setUser } = useAuth();

  const onValid = useCallback(
    async (input: ChangeUsernameInput) => {
      const updated = await accountApi.changeUsername(input);
      setUser(updated);
      notify({ tone: 'success', title: 'Username updated' });
    },
    [notify, setUser],
  );

  const { values, errors, status, formError, handleChange, handleSubmit } = useZodForm(
    changeUsernameSchema,
    { username: user.username },
    onValid,
  );
  const unchanged = values.username.trim() === user.username;

  return (
    <Card>
      <CardHeader title="Username" description="Identifies your account. Strangers never see it." />
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex-1">
          <Input label="Username" name="username" value={values.username} onChange={handleChange} error={errors.username} autoComplete="username" />
        </div>
        <Button type="submit" className="sm:mt-7" disabled={unchanged} loading={status === 'submitting'} leftIcon={<Save className="h-4 w-4" />}>
          Save
        </Button>
      </form>
      {formError && (
        <Alert tone="danger" className="mt-4">
          {formError}
        </Alert>
      )}
    </Card>
  );
}

const passwordInitial = { currentPassword: '', newPassword: '', confirmPassword: '' };

export function ChangePasswordForm() {
  const { notify } = useToast();
  const { setUser } = useAuth();

  const onValid = useCallback(
    async (input: ChangePasswordInput) => {
      const updated = await accountApi.changePassword(input);
      setUser(updated);
      notify({ tone: 'success', title: 'Password updated', description: 'Other devices have been signed out.' });
    },
    [notify, setUser],
  );

  const { values, errors, status, formError, handleChange, handleSubmit } = useZodForm(
    changePasswordSchema,
    passwordInitial,
    onValid,
    { resetOnSuccess: true },
  );

  return (
    <Card>
      <CardHeader title="Password" description="Changing your password signs you out on all other devices." />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Input
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={handleChange}
          error={errors.currentPassword}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="New password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={handleChange}
            error={errors.newPassword}
          />
          <Input
            label="Confirm new password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
          />
        </div>
        <Button type="submit" loading={status === 'submitting'} leftIcon={<KeyRound className="h-4 w-4" />}>
          Update password
        </Button>
      </form>
    </Card>
  );
}

export function DeleteAccountCard() {
  const { notify } = useToast();
  const { clearSession } = useAuth();
  const [open, setOpen] = useState(false);

  const onValid = useCallback(
    async (input: DeleteAccountInput) => {
      await accountApi.deleteAccount(input);
      setOpen(false);
      notify({ tone: 'success', title: 'Account deleted', description: 'You can still chat as a guest.' });
      clearSession();
    },
    [clearSession, notify],
  );

  const { values, errors, status, formError, handleChange, handleSubmit, reset } = useZodForm(
    deleteAccountSchema,
    { password: '' },
    onValid,
  );

  const close = () => {
    if (status === 'submitting') {
      return;
    }
    reset({ password: '' });
    setOpen(false);
  };

  return (
    <Card className="border-danger/30">
      <CardHeader title="Delete account" description="Permanently deletes your account and login details. This cannot be undone." />
      <Button variant="danger" onClick={() => setOpen(true)} leftIcon={<Trash2 className="h-4 w-4" />}>
        Delete my account
      </Button>
      <Modal
        open={open}
        onClose={close}
        dismissible={status !== 'submitting'}
        title="Delete your account?"
        description="Your account is removed immediately. You can still chat as a guest afterwards."
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <Input
            label="Confirm with your password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            error={errors.password}
          />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close} disabled={status === 'submitting'}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={status === 'submitting'}>
              Delete permanently
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
