import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bot,
  Building2,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FlagTriangleRight,
  FolderTree,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  User,
  Users,
  Sparkles,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; admin?: boolean };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "عمومی",
    items: [
      { to: "/dashboard", label: "داشبورد", icon: LayoutDashboard },
      { to: "/exams", label: "آزمون‌ها", icon: GraduationCap },
      { to: "/my-exams", label: "آزمون‌های من", icon: ClipboardList },
      { to: "/my-results", label: "نتایج من", icon: BarChart3 },
      { to: "/coach", label: "مربی هوشمند", icon: Sparkles },
      { to: "/organizations", label: "سازمان‌ها", icon: Building2 },
      { to: "/subscription", label: "اشتراک", icon: CreditCard },
      { to: "/profile", label: "پروفایل", icon: User },
    ],
  },
  {
    group: "مدیریت محتوا",
    items: [
      { to: "/categories", label: "دسته‌بندی‌ها", icon: FolderTree, admin: true },
      { to: "/subjects", label: "دروس", icon: ListChecks, admin: true },
      { to: "/questions", label: "بانک سوالات", icon: FileText, admin: true },
      { to: "/import", label: "ورود گروهی سوال", icon: FileSpreadsheet, admin: true },
      { to: "/question-reports", label: "گزارش سوالات", icon: FlagTriangleRight, admin: true },
    ],
  },
  {
    group: "مدیریت سامانه",
    items: [
      { to: "/results", label: "نتایج آزمون‌ها", icon: ScrollText, admin: true },
      { to: "/reports", label: "گزارش‌های مدیریتی", icon: BarChart3, admin: true },
      { to: "/subscriptions", label: "اشتراک کاربران", icon: CreditCard, admin: true },
      { to: "/users", label: "کاربران", icon: Users, admin: true },
      { to: "/settings", label: "تنظیمات", icon: Settings, admin: true },
      { to: "/ai-settings", label: "تنظیمات هوش مصنوعی", icon: Bot, admin: true },
      { to: "/audit", label: "لاگ فعالیت‌ها", icon: ShieldCheck, admin: true },
    ],
  },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { isAdmin } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className="space-y-6">
      {NAV.map((group) => {
        const items = group.items.filter((i) => !i.admin || isAdmin);
        if (items.length === 0) return null;
        return (
          <div key={group.group}>
            <p className="mb-2 px-3 text-xs font-medium text-muted-foreground">
              {group.group}
            </p>
            <ul className="space-y-1">
              {items.map((item) => {
                const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                        active
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="flex h-14 items-center gap-3 px-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="منو">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 overflow-y-auto bg-sidebar p-4">
              <SheetTitle className="mb-4 text-base">همراه استخدام</SheetTitle>
              <NavLinks onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <Link to="/dashboard" className="flex items-center gap-2 font-bold">
            <GraduationCap className="size-5 text-primary" />
            همراه استخدام
          </Link>

          <div className="ms-auto flex items-center gap-2">
            {isAdmin && (
              <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:inline">
                مدیر سامانه
              </span>
            )}
            <span className="hidden max-w-40 truncate text-sm text-muted-foreground sm:inline">
              {user?.email}
            </span>
            <Button variant="ghost" size="icon" aria-label="خروج" onClick={() => void signOut()}>
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-64 shrink-0 overflow-y-auto border-s bg-sidebar p-4 lg:block">
          <NavLinks />
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
