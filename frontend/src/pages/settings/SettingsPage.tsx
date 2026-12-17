import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { authService } from '../../services/auth.service';
import { changePasswordSchema, type ChangePasswordFormValues } from '../../validations/auth.schema';

export function SettingsPage() {
  const { admin, updateSession } = useAuth();
  const toast = useToast();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    try {
      const result = await authService.changePassword(values);
      updateSession(result.token, result.admin);
      reset();
      toast.success('Password updated', 'Your administrator password has been changed securely.');
    } catch (err) {
      toast.error('Password update failed', extractApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Administrator Profile</h2>
            <p className="text-sm text-slate-500">Active session details for your MWT Connect account.</p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">Name</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">{admin?.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">Email</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">{admin?.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">Role</dt>
            <dd className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              {admin?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
            <p className="text-sm text-slate-500">
              Updating your password immediately invalidates older authentication tokens.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4 max-w-md" noValidate>
          <Input
            label="Current Password"
            type={showCurrent ? 'text' : 'password'}
            error={errors.currentPassword?.message}
            rightElement={
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Toggle current password visibility"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            required
            {...register('currentPassword')}
          />

          <Input
            label="New Password"
            type={showNew ? 'text' : 'password'}
            hint="Min 8 chars with uppercase, lowercase, number, and symbol."
            error={errors.newPassword?.message}
            rightElement={
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Toggle new password visibility"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            required
            {...register('newPassword')}
          />

          <Input
            label="Confirm New Password"
            type="password"
            error={errors.confirmPassword?.message}
            required
            {...register('confirmPassword')}
          />

          <Button type="submit" isLoading={isSubmitting}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}
