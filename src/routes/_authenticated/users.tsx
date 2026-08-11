import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminGate } from "@/components/admin-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LoadingState, EmptyState, ErrorState, PageHeader } from "@/components/data-states";
import { formatDate, humanizeError } from "@/lib/format";
import { rpc } from "@/lib/supabase-rpc";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({
    meta: [
      { title: "کاربران | همراه استخدام" },
      { name: "description", content: "مدیریت کاربران و نقش‌ها" },
    ],
  }),
  component: () => (
    <AdminGate>
      <UsersPage />
    </AdminGate>
  ),
});

type Profile = {
  id: string; full_name: string; email: string | null; mobile: string | null;
  status: string; created_at: string;
};
type RoleRow = { user_id: string; role: "admin" | "candidate" };

function UsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [grantUser, setGrantUser] = useState<Profile | null>(null);

  const profilesQ = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, mobile, status, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Profile[];
    },
  });

  const rolesQ = useQuery({
    queryKey: ["admin-user-roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (error) throw error;
      return (data ?? []) as unknown as RoleRow[];
    },
  });

  const roleOf = useMemo(() => {
    const m = new Map<string, "admin" | "candidate">();
    (rolesQ.data ?? []).forEach((r) => m.set(r.user_id, r.role));
    return m;
  }, [rolesQ.data]);

  const setRoleMut = useMutation({
    mutationFn: (v: { user_id: string; role: "admin" | "candidate" }) =>
      rpc("admin_set_role", { _user_id: v.user_id, _role: v.role }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-user-roles"] }),
  });

  const toggleStatusMut = useMutation({
    mutationFn: async (v: { id: string; status: string }) => {
      const { error } = await supabase.from("profiles").update({ status: v.status }).eq("id", v.id);
      if (error) throw error;
      return null;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  const grantMut = useMutation({
    mutationFn: (v: { user_id: string; days: number }) =>
      rpc("admin_grant_subscription", { p_user_id: v.user_id, p_days: v.days, p_reason: "grant-by-admin" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      setGrantUser(null);
    },
  });

  const profiles = profilesQ.data ?? [];
  const term = search.trim().toLowerCase();
  const filtered = term
    ? profiles.filter((p) =>
        (p.full_name || "").toLowerCase().includes(term) ||
        (p.email || "").toLowerCase().includes(term) ||
        (p.mobile || "").toLowerCase().includes(term))
    : profiles;

  return (
    <div>
      <PageHeader title="کاربران" description="مدیریت کاربران، نقش‌ها و اشتراک‌ها" />

      <div className="mb-4 flex items-center gap-2">
        <div className="relative w-72 max-w-full">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pr-9" placeholder="جستجوی نام، ایمیل یا موبایل…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length} کاربر</span>
      </div>

      {profilesQ.isLoading || rolesQ.isLoading ? (
        <LoadingState rows={6} />
      ) : profilesQ.isError ? (
        <ErrorState error={profilesQ.error} onRetry={() => void profilesQ.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="کاربری یافت نشد" description="عبارت دیگری را جستجو کنید." />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>نام</TableHead>
                <TableHead>ایمیل</TableHead>
                <TableHead>موبایل</TableHead>
                <TableHead>نقش</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead className="w-64">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => {
                const role = roleOf.get(p.id) ?? "candidate";
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.full_name}</TableCell>
                    <TableCell dir="ltr" className="text-xs text-muted-foreground">{p.email ?? "—"}</TableCell>
                    <TableCell dir="ltr" className="text-xs text-muted-foreground">{p.mobile ?? "—"}</TableCell>
                    <TableCell>
                      <Select
                        value={role}
                        disabled={setRoleMut.isPending}
                        onValueChange={(v) => setRoleMut.mutate({ user_id: p.id, role: v as "admin" | "candidate" })}
                      >
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="candidate">داوطلب</SelectItem>
                          <SelectItem value="admin">مدیر</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.status === "active" ? "default" : "secondary"}>{p.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => setGrantUser(p)}>اعطای اشتراک</Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleStatusMut.mutate({ id: p.id, status: p.status === "active" ? "blocked" : "active" })}
                        >
                          {p.status === "active" ? "مسدود" : "فعال‌سازی"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {setRoleMut.isError && (
        <p className="mt-3 text-sm text-destructive">{humanizeError(setRoleMut.error)}</p>
      )}

      <Dialog open={!!grantUser} onOpenChange={(o) => !o && setGrantUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>اعطای اشتراک به {grantUser?.full_name}</DialogTitle>
            <DialogDescription>تعداد روز اشتراک فعال را وارد کنید.</DialogDescription>
          </DialogHeader>
          <GrantForm
            saving={grantMut.isPending}
            error={grantMut.isError ? humanizeError(grantMut.error) : null}
            onCancel={() => setGrantUser(null)}
            onGrant={(days) => grantUser && grantMut.mutate({ user_id: grantUser.id, days })}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GrantForm(props: { saving: boolean; error: string | null; onCancel: () => void; onGrant: (days: number) => void }) {
  const { saving, error, onCancel, onGrant } = props;
  const [days, setDays] = useState(30);
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!days || days <= 0) return;
      onGrant(Number(days));
    }}>
      <div className="space-y-2">
        <Label>روز اشتراک</Label>
        <Input type="number" min={1} value={days} onChange={(e) => setDays(Number(e.target.value))} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>انصراف</Button>
        <Button type="submit" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : "اعطا"}</Button>
      </DialogFooter>
    </form>
  );
}
