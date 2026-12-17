import type { ReactNode } from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left enterprise brand panel (desktop) */}
      <div className="hidden lg:flex lg:w-[44%] flex-col justify-between border-r border-slate-200 bg-emerald-950 p-12 text-white">
        <div className="flex items-center gap-3">
          <BrandLogo size="lg" surface="dark" />
          <div>
            <p className="text-base font-semibold tracking-tight">MWT Connect</p>
            <p className="text-xs text-emerald-200/80">Media Wave Technologies</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-800 bg-emerald-900/60 px-3 py-1 text-xs font-medium text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Internal Admin Platform
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white leading-snug">
            Internship & Client Operations, Unified.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-100/75">
            Centralized management for internship registrations, training domains, client engagements,
            project milestones, and financial tracking across Media Wave Technologies.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-200/65">
          <Building2 className="h-4 w-4" />
          <span>Authorized Media Wave Technologies Personnel Only</span>
        </div>
      </div>

      {/* Right auth form area */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
