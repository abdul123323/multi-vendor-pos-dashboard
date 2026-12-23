import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from '@/api/queryClient';
import { ConfirmDialogHost } from '@/components/modals/ConfirmDialog';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';
import AppRouter from '@/routes/AppRouter';

export default function App() {
  const theme = useUiStore((s) => s.theme);

  // Global 401 handling from the Axios interceptor
  useEffect(() => {
    const onUnauthorized = () => {
      useAuthStore.getState().logout();
      queryClient.clear();
      window.location.assign('/login');
    };
    window.addEventListener('rp:unauthorized', onUnauthorized);
    return () => window.removeEventListener('rp:unauthorized', onUnauthorized);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
      <ConfirmDialogHost />
      <Toaster position="top-right" richColors closeButton theme={theme === 'dark' ? 'dark' : 'light'} />
    </QueryClientProvider>
  );
}
