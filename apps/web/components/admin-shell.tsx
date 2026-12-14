'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  CalendarDays,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
} from 'lucide-react';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui';
import { ThemeToggle } from './theme-toggle';

const navigation = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/content', label: 'Content', icon: FileText },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarDays },
  { href: '/admin/leads', label: 'Leads', icon: Users },
  { href: '/admin/audit', label: 'Audit', icon: ClipboardCheck },
];

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return navigation.map(({ href, label, icon: Icon }) => {
    const active = pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`));
    return (
      <Link
        key={href}
        className="admin-nav-link"
        href={href}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        onClick={onNavigate}
      >
        <Icon aria-hidden="true" size={19} />
        <span className="admin-nav-label">{label}</span>
      </Link>
    );
  });
}

export function AdminShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="admin-frame" data-collapsed={collapsed}>
      <aside className="admin-sidebar admin-desktop-sidebar" aria-label="Admin sidebar">
        <Link className="admin-sidebar-brand inline-flex items-center gap-2" href="/admin">
          <Activity aria-hidden="true" className="shrink-0 text-primary" size={21} />
          <span>Acquisition Tracker</span>
        </Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          <NavigationLinks />
        </nav>
        <Button
          className="mt-auto justify-start"
          variant="ghost"
          size="sm"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden="true" size={18} />
          ) : (
            <PanelLeftClose aria-hidden="true" size={18} />
          )}
          {!collapsed && <span>Collapse sidebar</span>}
        </Button>
      </aside>

      <div className="admin-content">
        <header className="admin-topbar">
          <div className="admin-topbar-start">
            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
              <DialogTrigger asChild>
                <Button
                  className="admin-mobile-menu"
                  variant="outline"
                  size="icon"
                  aria-label="Open admin navigation"
                >
                  <Menu aria-hidden="true" size={19} />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>Admin navigation</DialogTitle>
                  <DialogDescription>Move between demo management areas.</DialogDescription>
                </DialogHeader>
                <nav className="admin-mobile-nav" aria-label="Admin navigation">
                  <NavigationLinks onNavigate={() => setMobileOpen(false)} />
                </nav>
              </DialogContent>
            </Dialog>
            <span className="font-display text-sm font-semibold">Admin workspace</span>
          </div>
          <div className="admin-topbar-actions">
            <span className="hidden text-sm text-muted-foreground sm:inline">Demo data only</span>
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" className="admin-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
