import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AuthLayout } from '../../layouts/AuthLayout';
import { extractApiError } from '../../services/api';
import { loginSchema, type LoginFormValues } from '../../validations/auth.schema';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values);
      toast.success('Welcome back', 'Signed in to MWT Connect.');
      navigate(fromPath, { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Unable to sign in with those credentials.');
      setServerError(msg);
      toast.error('Authentication failed', msg);
    }
  };

  return (
    <AuthLayout>
      <div className="mb-8 lg:hidden flex items-center gap-3">
        <BrandLogo size="md" surface="light" />
        <div>
          <p className="text-sm font-semibold text-slate-900">MWT Connect</p>
          <p className="text-xs text-slate-500">Media Wave Technologies</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-xs">
        <div className="mb-6">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Admin Sign In</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your administrator credentials to access the workspace.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            placeholder="admin@mediawavetech.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            required
            {...register('email')}
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            leftIcon={<Lock className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            error={errors.password?.message}
            required
            {...register('password')}
          />

          <Button type="submit" className="w-full mt-2" isLoading={isSubmitting}>
            Sign In to Dashboard
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
          Public registration is disabled. Contact system administrator for access.
        </div>
      </div>
    </AuthLayout>
  );
}
