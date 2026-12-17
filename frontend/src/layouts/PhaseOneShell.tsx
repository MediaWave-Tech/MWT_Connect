import { Link } from 'react-router-dom';
import { LogOut, Settings, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function PhaseOneShell({ children }: { children?: React.ReactNode }) {
  const { admin, logout } = useAuth();
  const toast = useToast();

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out', 'You have been logged out securely.');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-xs font-semibold text-white">
              MW
            </div>
            <span className="text-sm font-semibold text-slate-900">MWT Connect</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-500">{admin?.email}</span>
            <Link to="/settings">
              <Button variant="outline" size="sm" leftIcon={<Settings className="h-3.5 w-3.5" />}>
                Security Settings
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={handleLogout}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {children || (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
              <h1 className="text-lg font-semibold text-slate-900">
                Phase 1 Authenticated Session Verified
              </h1>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Signed in as <span className="font-medium text-slate-900">{admin?.name}</span>. Protected
              routing, JWT session verification, and password management are active. Phase 2 will introduce
              the full enterprise sidebar, navigation, and live IST KPI dashboard.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
