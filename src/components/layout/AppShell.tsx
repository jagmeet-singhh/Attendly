'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Settings,
  Upload,
  WifiOff,
} from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, mobilePrimary: true },
  { href: '/timetable', label: 'Timetable', icon: CalendarDays, mobilePrimary: true },
  { href: '/timetable/import', label: 'Import Photo', icon: Upload, mobilePrimary: false },
  { href: '/attendance', label: 'Attendance', icon: CheckSquare, mobilePrimary: true },
  { href: '/analytics', label: 'Analytics', icon: BarChart3, mobilePrimary: true },
  { href: '/settings/notifications', label: 'Notifications', icon: Bell, mobilePrimary: false },
  { href: '/settings/profile', label: 'Profile & Dates', icon: Settings, mobilePrimary: false },
];

export function AppShell({
  children,
  userEmail,
  mode,
}: {
  children: React.ReactNode;
  userEmail: string;
  mode: 'supabase' | 'local';
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isOffline = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener('offline', onStoreChange);
      window.addEventListener('online', onStoreChange);
      return () => {
        window.removeEventListener('offline', onStoreChange);
        window.removeEventListener('online', onStoreChange);
      };
    },
    () => !navigator.onLine,
    () => false
  );

  // Register Service Worker on app load & listen for notification action updates
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'ATTENDANCE_UPDATED') {
        router.refresh();
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [router]);

  // In Local Prototype Mode, check due server outbox every 30s while app is open
  // so scheduled end-of-class reminders fire automatically without external Cron.
  useEffect(() => {
    if (mode !== 'local') return;
    const interval = setInterval(() => {
      fetch('/api/push/process-due', { method: 'POST' }).catch(() => {});
    }, 30_000);
    return () => clearInterval(interval);
  }, [mode]);

  async function handleSignOut() {
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#14213D]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-[#E2E8F0] lg:bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#E2E8F0] px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold text-white">
            A
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-[#14213D]">Attendly</span>
            <p className="text-[11px] leading-none text-[#64748B]">Smart Attendance</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === '/timetable' && pathname === '/timetable');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 text-[#2563EB]'
                    : 'text-[#14213D] hover:bg-slate-100'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-3">
          {mode === 'local' && (
            <div className="mb-2 rounded-lg bg-blue-50 px-2.5 py-2 text-xs text-[#2563EB]">
              Local Prototype Mode
            </div>
          )}
          <div className="flex items-center justify-between gap-2 px-1 py-1">
            <span className="truncate text-xs text-[#64748B]" title={userEmail}>
              {userEmail}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#14213D]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2563EB] text-xs font-bold text-white">
              A
            </div>
            <span className="text-sm font-bold text-[#14213D]">Attendly</span>
          </div>
          <div className="hidden lg:block text-xs text-[#64748B]">
            {mode === 'local'
              ? 'Local prototype workspace · Connect Supabase & Gemini keys in .env.local for cloud deployment'
              : 'Synced with Supabase'}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/timetable/import"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14213D] hover:bg-slate-50 lg:hidden"
            >
              <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Import</span>
            </Link>
            <Link
              href="/settings/notifications"
              aria-label="Notification settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14213D] hover:bg-slate-50"
            >
              <Bell className="h-3.5 w-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Reminders</span>
            </Link>
            <Link
              href="/settings/profile"
              aria-label="Profile settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14213D] hover:bg-slate-50 lg:hidden"
            >
              <Settings className="h-3.5 w-3.5 text-[#64748B]" />
            </Link>
          </div>
        </header>

        {isOffline && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-[#D97706] sm:px-6">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You are offline. Changes will need connectivity to sync with the server.</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#E2E8F0] bg-white lg:hidden"
      >
        {NAV_ITEMS.filter((i) => i.mobilePrimary).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium',
                active ? 'text-[#2563EB]' : 'text-[#64748B]'
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
