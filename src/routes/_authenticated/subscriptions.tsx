import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { AdminGate } from "@/components/admin-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LoadingState, EmptyState, ErrorState, PageHeader } from "@/components/data-states";
import { formatDateTime, humanizeError } from "@/lib/format";
import { rpc } from "@/lib/supabase-rpc";

export const Route = createFileRoute("/_authenticated/subscriptions")({
  head: () => ({
    meta: [
      { title: "اشتراک‌ها | همراه استخدام" },
      { name: "description", content: "مدیریت اشتراک کاربران" },
    ],
  }),
  component: () => (
    <AdminGate>
      <SubscriptionsPage />
    </AdminGate>
  ),
});

type SubRow = {
  id: string; user_id: string; full_name: string; email: string | null; mobile: string | null;
  plan_title: string | null; status: string; started_at: string; expires_at: string | null; created_at: string;
};

function SubscriptionsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [grantUser, setGrantUser] = useState<SubRow | null>(null);

  const query = useQuery({
    queryKey: ["admin-subscriptions", search, status],
    queryFn: () =>
      rpc<SubRow[]>("admin_list_subscriptions", { p_search: search || null, p_status: status || null }),
  });

  const setStatusMut = useMutation({
    mutationFn: (v: { user_id: string; status: string }) =>
      rpc("admin_set_subscription_status", { p_user_id: v.user_id, p_status: v.status, p_reason: "admin-action" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-subscriptions"] });
      void qc.invalidateQueries({ queryKey: ["admin-sub-stats"] });
    },
  });

  const grantMut = useMutation({
    mutationFn: (v: { user_id: string; days: number }) =>
      rpc("admin_grant_subscription", { p_user_id: v.user_id, p_days: v.days, p_reason: "grant-by-admin" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-subscriptions"] });
      void qc.invalidateQueries({ queryKey: ["admin-sub-stats"] });
      setGrantUser(null);
    },
  });

  const rows = query.data ?? [];

  return (
    <div>
      <PageHeader title="اشتراک‌ها" description="مدیریت اشتراک کاربران" />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-72 max-w-full">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pr-9" placeholder="جستجوی نام، ایمیل یا موبایل…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40"><SelectValue placeholder="همه وضعیت‌ها" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="">همه وضعیت‌ها</SelectItem>
            <SelectItem value="active">فعال</SelectItem>
            <SelectItem value="trial">آزمایشی</SelectItem>
            <SelectItem value="expired">منقضی</SelectItem>
            <SelectItem value="cancelled">لغو شده</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingState rows={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="اشتراکی یافت نشد" description="فیلترهای دیگری را امتحان کنید." />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>کاربر</TableHead>
                <TableHead>پلن</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>شروع</TableHead>
                <TableHead>انقضا</TableHead>
                <TableHead className="w-56">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.full_name}</div>
                    <div dir="ltr" className="text-xs text-muted-foreground">{s.email ?? s.mobile ?? ""}</div>
                  </TableCell>
                  <TableCell className="text-sm">{s.plan_title ?? "—"}</TableCell>
                  <TableCell><Badge variant={s.status === "active" ? "default" : s.status === "trial" ? "secondary" : "outline"}>{s.status}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDateTime(s.started_at)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{s.expires_at ? formatDateTime(s.expires_at) : "—"}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setGrantUser(s)}>تمدید</Button>
                      {s.status !== "active" && (
                        <Button size="sm" variant="default" onClick={() => setStatusMut.mutate({ user_id: s.user_id, status: "active" })}>
                          فعال‌سازی
                        </Button>
                      )}
                      {s.status === "active" && (
                        <Button size="sm" variant="destructive" onClick={() => setStatusMut.mutate({ user_id: s.user_id, status: "cancelled" })}>
                          لغو
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {setStatusMut.isError && <p className="mt-2 text-sm text-destructive">{humanizeError(setStatusMut.error)}</p>}

      <Dialog open={!!grantUser} onOpenChange={(o) => !o && setGrantUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تمدید اشتراک {grantUser?.full_name}</DialogTitle>
            <DialogDescription>تعداد روز تمدید را وارد کنید.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const days = Number(new FormData(e.currentTarget).get("days"));
            if (days > 0 && grantUser) grantMut.mutate({ user_id: grantUser.user_id, days });
          }}>
            <div className="space-y-2">
              <Label>روز تمدید</Label>
              <Input type="number" name="days" min={1} defaultValue={30} required />
            </div>
            {grantMut.isError && <p className="text-sm text-destructive">{humanizeError(grantMut.error)}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGrantUser(null)}>انصراف</Button>
              <Button type="submit" disabled={grantMut.isPending}>
                {grantMut.isPending ? <Loader2 className="size-4 animate-spin" /> : "تمدید"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
