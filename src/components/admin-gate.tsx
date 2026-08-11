import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { EmptyState } from "@/components/data-states";

/**
 * Guards admin-only UI. Real enforcement happens inside the DB functions
 * (is_admin()); this only prevents non-admins from seeing admin screens.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { isAdmin, roleLoading } = useAuth();

  if (roleLoading) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        در حال بررسی دسترسی…
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-8 text-destructive" />}
        title="دسترسی محدود"
        description="این بخش فقط برای مدیران سامانه در دسترس است."
      />
    );
  }

  return <>{children}</>;
}
