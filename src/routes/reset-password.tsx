import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { humanizeError } from "@/lib/format";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "بازیابی رمز عبور | همراه استخدام" },
      { name: "description", content: "تعیین رمز عبور جدید برای حساب کاربری" },
      { property: "og:title", content: "بازیابی رمز عبور | همراه استخدام" },
      { property: "og:description", content: "تعیین رمز عبور جدید برای حساب کاربری" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [valid, setValid] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : "");
    const type = params.get("type");
    if (type === "recovery") setValid(true);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error(humanizeError(error));
      return;
    }
    toast.success("رمز عبور با موفقیت تغییر کرد.");
    void navigate({ to: "/dashboard" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4" dir="rtl">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 text-lg font-extrabold">
          <GraduationCap className="size-6 text-primary" />
          همراه استخدام
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>تعیین رمز عبور جدید</CardTitle>
          </CardHeader>
          <CardContent>
            {valid ? (
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">رمز عبور جدید</Label>
                  <Input
                    id="password"
                    type="password"
                    dir="ltr"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "در حال ذخیره…" : "ذخیره رمز عبور"}
                </Button>
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">
                لینک بازیابی نامعتبر یا منقضی شده است. برای دریافت لینک جدید از صفحه ورود استفاده
                کنید.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
