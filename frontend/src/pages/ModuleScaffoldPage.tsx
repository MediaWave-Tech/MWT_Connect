import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DashboardLayout } from '../layouts/DashboardLayout';

interface ModuleScaffoldPageProps {
  title: string;
  subtitle: string;
  phaseLabel: string;
}

export function ModuleScaffoldPage({ title, subtitle, phaseLabel }: ModuleScaffoldPageProps) {
  return (
    <DashboardLayout
      title={title}
      subtitle={subtitle}
      actions={
        <Link to="/dashboard">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Dashboard
          </Button>
        </Link>
      }
    >
      <Card className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <Layers className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          {subtitle}. Scheduled for implementation in <span className="font-medium text-slate-700">{phaseLabel}</span>.
        </p>
      </Card>
    </DashboardLayout>
  );
}
