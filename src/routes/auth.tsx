import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AuthLayout } from "@/components/auth-layout";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { humanizeError } from "@/lib/format";
import { cn } from "@/lib/utils";

type View = "signin" | "signup" | "forgot";

function safeInternalPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (!value.startsWith("/") || value.startsWith("//")) return undefined;
  return value;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { returnTo?: string | undefined; tab?: View | undefined } => ({
    returnTo: safeInternalPath(s["returnTo"]),
    tab: s["tab"] === "signup" || s["tab"] === "forgot" ? (s["tab"] as View) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "ورود و ثبت‌نام | همراه استخدام" },
      {
        name: "description",
        content:
          "ورود یا ثبت‌نام رایگان در همراه استخدام؛ دسترسی به آزمون‌های استخدامی زمان‌دار و کارنامه تحلیلی.",
      },
      { property: "og:title", content: "ورود و ثبت‌نام | همراه استخدام" },
      {
        property: "og:description",
        content: "ورود یا ثبت‌نام رایگان در سامانه آزمون‌های آنلاین استخدامی همراه استخدام.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const signInSchema = z.object({
  email: z.string().trim().min(1, "ایمیل را وارد کنید.").email("قالب ایمیل معتبر نیست."),
  password: z.string().min(1, "رمز عبور را وارد کنید."),
});

const signUpSchema = z
  .object({
    fullName: z.string().trim().min(3, "نام و نام خانوادگی حداقل ۳ کاراکتر باشد."),
    email: z.string().trim().min(1, "ایمیل را وارد کنید.").email("قالب ایمیل معتبر نیست."),
    password: z
      .string()
      .min(8, "رمز عبور حداقل ۸ کاراکتر باشد.")
      .regex(/[A-Za-z]/, "رمز عبور باید حداقل یک حرف داشته باشد.")
      .regex(/[0-9]/, "رمز عبور باید حداقل یک عدد داشته باشد."),
    confirmPassword: z.string().min(1, "تکرار رمز عبور را وارد کنید."),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "پذیرش قوانین الزامی است." }) }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "رمز عبور و تکرار آن یکسان نیستند.",
  });

const forgotSchema = z.object({
  email: z.string().trim().min(1, "ایمیل را وارد کنید.").email("قالب ایمیل معتبر نیست."),
});

function FieldError({ id, message }: { id: string; message?: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

function maskEmail(email: string) {
  const [name = "", domain = ""] = email.split("@");
  const visible = name.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(name.length - 2, 2))}@${domain}`;
}

function passwordStrength(value: string) {
  let score = 0;
  if (value.length >= 8) score++;
  if (/[A-Za-z]/.test(value) && /[0-9]/.test(value)) score++;
  if (value.length >= 12) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  const labels = ["بسیار ضعیف", "ضعیف", "متوسط", "خوب", "قوی"];
  return { score, label: labels[score] ?? labels[0]! };
}

function AuthPage() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const { returnTo, tab } = Route.useSearch();
  const [view, setView] = useState<View>(tab ?? "signin");

  const destination = returnTo ?? "/dashboard";

  useEffect(() => {
    if (!authLoading && session) {
      void navigate({ to: destination, replace: true });
    }
  }, [authLoading, session, destination, navigate]);

  if (authLoading || session) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-muted/40 text-muted-foreground"
        dir="rtl"
        aria-live="polite"
      >
        <Loader2 className="me-2 size-5 animate-spin" aria-hidden="true" />
        در حال بررسی وضعیت حساب…
      </div>
    );
  }

  if (view === "forgot") {
    return <ForgotView onBack={() => setView("signin")} />;
  }

  return (
    <AuthLayout
      title="ورود یا ثبت‌نام"
      description="برای شرکت در آزمون‌ها و مشاهده کارنامه، وارد حساب خود شوید یا حساب جدید بسازید."
    >
      <Tabs value={view} onValueChange={(v) => setView(v as View)}>
        <TabsList className="mb-6 w-full">
          <TabsTrigger value="signin" className="flex-1">
            ورود
          </TabsTrigger>
          <TabsTrigger value="signup" className="flex-1">
            ثبت‌نام
          </TabsTrigger>
        </TabsList>

        <TabsContent value="signin">
          <SignInForm
            destination={destination}
            onForgot={() => setView("forgot")}
            onSignUp={() => setView("signup")}
          />
        </TabsContent>

        <TabsContent value="signup">
          <SignUpForm destination={destination} onSignIn={() => setView("signin")} />
        </TabsContent>
      </Tabs>
    </AuthLayout>
  );
}

function SignInForm({
  destination,
  onForgot,
  onSignUp,
}: {
  destination: string;
  onForgot: () => void;
  onSignUp: () => void;
}) {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });
    if (error) {
      const message = humanizeError(error);
      setFormError(message);
      toast.error(message);
      setFocus("password");
      return;
    }
    toast.success("خوش آمدید!");
    void navigate({ to: destination, replace: true });
  });

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <div className="space-y-2">
        <Label htmlFor="signin-email">ایمیل</Label>
        <Input
          id="signin-email"
          type="email"
          dir="ltr"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "signin-email-error" : undefined}
          {...register("email")}
        />
        <FieldError id="signin-email-error" message={errors.email?.message} />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="signin-password">رمز عبور</Label>
          <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onForgot}>
            رمز عبور را فراموش کرده‌اید؟
          </Button>
        </div>
        <PasswordInput
          id="signin-password"
          autoComplete="current-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "signin-password-error" : undefined}
          {...register("password")}
        />
        <FieldError id="signin-password-error" message={errors.password?.message} />
      </div>

      <div aria-live="polite">
        {formError && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {formError}
          </p>
        )}
      </div>

      <Button type="submit" className="min-h-11 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {isSubmitting ? "در حال ورود…" : "ورود به حساب"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        حساب کاربری ندارید؟{" "}
        <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={onSignUp}>
          ثبت‌نام رایگان
        </Button>
      </p>
    </form>
  );
}

function SignUpForm({ destination, onSignIn }: { destination: string; onSignIn: () => void }) {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false as unknown as true,
    },
  });

  const passwordValue = watch("password") ?? "";
  const strength = useMemo(() => passwordStrength(passwordValue), [passwordValue]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((v) => v - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: values.fullName },
      },
    });
    if (error) {
      const message = humanizeError(error);
      setFormError(message);
      toast.error(message);
      return;
    }
    if (!data.session) {
      setRegisteredEmail(values.email);
      setResendCooldown(60);
      return;
    }
    toast.success("حساب شما ساخته شد.");
    void navigate({ to: destination, replace: true });
  });

  const resend = async () => {
    if (!registeredEmail || resendCooldown > 0) return;
    const { error } = await supabase.auth.resend({ type: "signup", email: registeredEmail });
    if (error) {
      toast.error(humanizeError(error));
      return;
    }
    setResendCooldown(60);
    toast.success("ایمیل تأیید دوباره ارسال شد.");
  };

  if (registeredEmail) {
    return (
      <div className="space-y-5 text-center" aria-live="polite">
        <MailCheck className="mx-auto size-12 text-success" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">ثبت‌نام انجام شد</h2>
          <p className="text-sm leading-7 text-muted-foreground">
            لینک تأیید به نشانی <span dir="ltr">{maskEmail(registeredEmail)}</span> ارسال شد. صندوق
            ورودی و پوشه Spam خود را بررسی کنید و روی لینک تأیید کلیک کنید.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => void resend()}
          disabled={resendCooldown > 0}
        >
          {resendCooldown > 0
            ? `ارسال مجدد تا ${new Intl.NumberFormat("fa-IR").format(resendCooldown)} ثانیه دیگر`
            : "ارسال مجدد ایمیل تأیید"}
        </Button>
        <Button type="button" variant="link" className="text-sm" onClick={onSignIn}>
          بازگشت به صفحه ورود
        </Button>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <div className="space-y-2">
        <Label htmlFor="signup-name">نام و نام خانوادگی</Label>
        <Input
          id="signup-name"
          autoComplete="name"
          aria-invalid={!!errors.fullName}
          aria-describedby={errors.fullName ? "signup-name-error" : undefined}
          {...register("fullName")}
        />
        <FieldError id="signup-name-error" message={errors.fullName?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="signup-email">ایمیل</Label>
        <Input
          id="signup-email"
          type="email"
          dir="ltr"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "signup-email-error" : undefined}
          {...register("email")}
        />
        <FieldError id="signup-email-error" message={errors.email?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="signup-password">رمز عبور</Label>
        <PasswordInput
          id="signup-password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "signup-password-error" : "signup-password-strength"}
          {...register("password")}
        />
        <div className="flex items-center gap-2" id="signup-password-strength">
          <div className="flex flex-1 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i < strength.score ? "bg-success" : "bg-muted",
                )}
              />
            ))}
          </div>
          <span className="text-xs text-muted-foreground">قدرت رمز: {strength.label}</span>
        </div>
        <FieldError id="signup-password-error" message={errors.password?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="signup-confirm">تکرار رمز عبور</Label>
        <PasswordInput
          id="signup-confirm"
          autoComplete="new-password"
          aria-invalid={!!errors.confirmPassword}
          aria-describedby={errors.confirmPassword ? "signup-confirm-error" : undefined}
          {...register("confirmPassword")}
        />
        <FieldError id="signup-confirm-error" message={errors.confirmPassword?.message} />
      </div>

      <div className="space-y-2">
        <div className="flex items-start gap-3">
          <Checkbox
            id="signup-terms"
            checked={watch("acceptTerms") === true}
            aria-invalid={!!errors.acceptTerms}
            aria-describedby={errors.acceptTerms ? "signup-terms-error" : undefined}
            onCheckedChange={(checked) =>
              setValue("acceptTerms", (checked === true) as true, { shouldValidate: true })
            }
          />
          <Label htmlFor="signup-terms" className="text-sm font-normal leading-6">
            قوانین استفاده و سیاست حریم خصوصی سامانه را می‌پذیرم.
          </Label>
        </div>
        <FieldError id="signup-terms-error" message={errors.acceptTerms?.message} />
      </div>

      <div aria-live="polite">
        {formError && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {formError}
          </p>
        )}
      </div>

      <Button type="submit" className="min-h-11 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {isSubmitting ? "در حال ثبت‌نام…" : "ایجاد حساب کاربری"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        قبلاً ثبت‌نام کرده‌اید؟{" "}
        <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={onSignIn}>
          ورود به حساب
        </Button>
      </p>
    </form>
  );
}

function ForgotView({ onBack }: { onBack: () => void }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      const message = humanizeError(error);
      setFormError(message);
      toast.error(message);
      return;
    }
    setSentTo(values.email);
  });

  return (
    <AuthLayout
      title="بازیابی رمز عبور"
      description="نشانی ایمیل حساب خود را وارد کنید تا لینک تعیین رمز جدید برایتان ارسال شود."
    >
      {sentTo ? (
        <div className="space-y-5 text-center" aria-live="polite">
          <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden="true" />
          <p className="text-sm leading-7 text-muted-foreground">
            لینک بازیابی به نشانی <span dir="ltr">{maskEmail(sentTo)}</span> ارسال شد. اگر ایمیل را
            دریافت نکردید، پوشه Spam را بررسی کنید.
          </p>
          <Button type="button" variant="outline" className="min-h-11 w-full" onClick={onBack}>
            <ArrowRight className="size-4" aria-hidden="true" />
            بازگشت به ورود
          </Button>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit} noValidate>
          <div className="space-y-2">
            <Label htmlFor="forgot-email">ایمیل</Label>
            <Input
              id="forgot-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "forgot-email-error" : undefined}
              {...register("email")}
            />
            <FieldError id="forgot-email-error" message={errors.email?.message} />
          </div>

          <div aria-live="polite">
            {formError && (
              <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {formError}
              </p>
            )}
          </div>

          <Button type="submit" className="min-h-11 w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? "در حال ارسال…" : "ارسال لینک بازیابی"}
          </Button>

          <Button type="button" variant="link" className="w-full text-sm" onClick={onBack}>
            بازگشت به ورود
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Link to="/" className="rounded hover:text-foreground">
          بازگشت به صفحه اصلی
        </Link>
      </p>
    </AuthLayout>
  );
}
