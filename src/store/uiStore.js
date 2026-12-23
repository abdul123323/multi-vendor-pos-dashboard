import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const applyTheme = (theme) => {
  const root = document.documentElement;
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', dark);
};

export const useUiStore = create(
  persist(
    (set, get) => ({
      theme: 'light', // 'light' | 'dark' | 'system'
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      compactTables: false,
      readNotifications: [],

      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileSidebar: (mobileSidebarOpen) => set({ mobileSidebarOpen }),
      setCompactTables: (compactTables) => set({ compactTables }),
      markNotificationsRead: (ids) => set({ readNotifications: [...new Set([...get().readNotifications, ...ids])].slice(-500) }),
    }),
    {
      name: 'rp-ui',
      onRehydrateStorage: () => (state) => state && applyTheme(state.theme),
    },
  ),
);
