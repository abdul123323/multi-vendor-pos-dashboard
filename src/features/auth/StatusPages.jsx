import { Link } from 'react-router-dom';
import { ShieldAlert, Compass } from 'lucide-react';
import { Button } from '@/components/common/Button';

function StatusPage({ icon: Icon, code, title, message }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
        <Icon className="h-7 w-7 text-slate-500" />
      </div>
      <p className="text-sm font-semibold text-brand-600">{code}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">{message}</p>
      <Link to="/" className="mt-6">
        <Button>Go to home</Button>
      </Link>
    </div>
  );
}

export const ForbiddenPage = () => <StatusPage icon={ShieldAlert} code="403" title="Access restricted" message="Your role does not have permission to view this page. Contact your business owner if you need access." />;

export const NotFoundPage = () => <StatusPage icon={Compass} code="404" title="Page not found" message="The page you are looking for doesn't exist or has been moved." />;
