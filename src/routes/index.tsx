import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  Building2,
  CheckCircle2,
  FolderTree,
  ListChecks,
  Play,
  ShieldCheck,
  Sparkles,
  Timer,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CardsLoading, EmptyState, ErrorState } from "@/components/data-states";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { SectionHeading } from "@/components/section-heading";
import { ExamCard } from "@/components/exam-card";
import { formatNumber, formatPrice } from "@/lib/format";
import { useAuth } from "@/hooks/use-auth";
import type { CatalogTree, Plan, PublicExam } from "@/lib/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "همراه استخدام | آزمون‌های آنلاین استخدامی بانک‌ها و سازمان‌ها" },
      {
        name: "description",
        content:
          "آمادگی، تمرین و تحلیل عملکرد در آزمون‌های استخدامی بانک‌ها و سازمان‌ها با آزمون‌های آنلاین زمان‌دار و کارنامه تحلیلی.",
      },
      { property: "og:title", content: "همراه استخدام | آزمون‌های آنلاین استخدامی" },
      {
        property: "og:description",
        content: "سامانه تخصصی آزمون‌های آنلاین استخدامی برای آمادگی، تمرین و سنجش عملکرد.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const STEPS = [
  {
    icon: UserPlus,
    title: "ثبت‌نام رایگان",
    text: "با ایمیل خود در چند ثانیه حساب بسازید و پروفایل داوطلبی خود را تکمیل کنید.",
  },
  {
    icon: ListChecks,
    title: "انتخاب آزمون",
    text: "بر اساس سازمان، دسته‌بندی، سال و درس، آزمون مناسب خود را پیدا کنید.",
  },
  {
    icon: Play,
    title: "شرکت در آزمون زمان‌دار",
    text: "در محیطی شبیه آزمون واقعی پاسخ دهید؛ پاسخ‌ها لحظه‌ای ذخیره می‌شوند.",
  },
  {
    icon: BarChart3,
    title: "مشاهده کارنامه و مرور",
    text: "نمره، درصد و پاسخ صحیح هر سوال را همراه با تحلیل عملکرد ببینید.",
  },
];

const BENEFITS = [
  {
    icon: Timer,
    title: "شبیه‌سازی دقیق زمان",
    text: "شمارش معکوس، ثبت خودکار پاسخ و ارسال در پایان زمان مجاز.",
  },
  {
    icon: BarChart3,
    title: "کارنامه تحلیلی",
    text: "تفکیک پاسخ‌های صحیح، غلط و بی‌پاسخ به‌همراه نمره نهایی و درصد.",
  },
  {
    icon: ShieldCheck,
    title: "امنیت و انصاف",
    text: "کلید پاسخ‌ها فقط پس از پایان آزمون و در چارچوب مجوز نمایش داده می‌شود.",
  },
  {
    icon: FolderTree,
    title: "بانک سوال دسته‌بندی‌شده",
    text: "سوالات بر اساس دسته‌بندی، درس و سطح دشواری سازمان‌دهی شده‌اند.",
  },
];

const FAQ = [
  {
    q: "برای شرکت در آزمون‌ها باید هزینه پرداخت کنم؟",
    a: "بخشی از آزمون‌ها رایگان است و برای دسترسی به آزمون‌های ویژه می‌توانید یکی از طرح‌های اشتراک را تهیه کنید.",
  },
  {
    q: "آیا پاسخ‌های من در میانه آزمون ذخیره می‌شود؟",
    a: "بله؛ هر پاسخ به‌صورت خودکار و لحظه‌ای ذخیره می‌شود و در صورت قطع اتصال، می‌توانید ادامه دهید.",
  },
  {
    q: "کارنامه شامل چه اطلاعاتی است؟",
    a: "تعداد پاسخ‌های صحیح، غلط و بی‌پاسخ، نمره کسب‌شده، درصد و وضعیت قبولی، همراه با امکان مرور تک‌تک سوالات.",
  },
  {
    q: "چند بار می‌توانم در یک آزمون شرکت کنم؟",
    a: "سقف تعداد تلاش برای هر آزمون توسط مدیر سامانه تعیین می‌شود و در صفحه جزئیات همان آزمون نمایش داده می‌شود.",
  },
  {
    q: "پرداخت اشتراک از چه درگاهی انجام می‌شود؟",
    a: "پرداخت‌ها از طریق درگاه زرین‌پال انجام می‌شود و پس از تأیید تراکنش، اشتراک به‌صورت خودکار فعال می‌گردد.",
  },
];

function LandingPage() {
  const { session } = useAuth();
  const isAuthed = Boolean(session);

  const examsQuery = useQuery({
    queryKey: ["landing-exams"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_exams_public", {
        p_page: 1,
        p_page_size: 6,
      });
      if (error) throw error;
      return data as unknown as { items: PublicExam[]; total: number };
    },
  });

  const catalogQuery = useQuery({
    queryKey: ["landing-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("exam_catalog_tree");
      if (error) throw error;
      return data as unknown as CatalogTree;
    },
  });

  const plansQuery = useQuery({
    queryKey: ["landing-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans")
        .select("id, title, price, duration_months, is_active, display_order")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Plan[];
    },
  });

  const exams = examsQuery.data?.items ?? [];
  const catalog = catalogQuery.data;
  const plans = plansQuery.data ?? [];
  const rootCategories = (catalog?.categories ?? []).filter((c) => !c.parent_id);
  const categories = rootCategories.length > 0 ? rootCategories : (catalog?.categories ?? []);

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <PublicHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b bg-gradient-to-bl from-primary/10 via-background to-background">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
            <Badge variant="secondary" className="mb-4 gap-1">
              <Sparkles className="size-3.5" aria-hidden="true" />
              آمادگی هوشمند برای آزمون‌های استخدامی
            </Badge>
            <h1 className="max-w-3xl text-3xl font-extrabold leading-tight text-foreground sm:text-5xl">
              آینده شغلی شما با تمرین هدفمند شکل می‌گیرد
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
              سامانه تخصصی آزمون‌های آنلاین استخدامی بانک‌ها و سازمان‌ها؛ آزمون زمان‌دار، بانک سوال
              دسته‌بندی‌شده و کارنامه تحلیلی برای سنجش دقیق آمادگی شما.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="min-h-12">
                <Link to="/exams">
                  مشاهده آزمون‌ها
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="min-h-12">
                <Link
                  to={isAuthed ? "/dashboard" : "/auth"}
                  {...(isAuthed ? {} : { search: { tab: "signup" as const } })}
                >
                  {isAuthed ? "ورود به داشبورد" : "ثبت‌نام رایگان"}
                </Link>
              </Button>
            </div>

            <dl className="mt-12 grid gap-4 sm:grid-cols-3">
              <StatBox label="آزمون‌های منتشرشده" value={examsQuery.data?.total} />
              <StatBox label="سازمان‌ها و بانک‌ها" value={catalog?.organizations.length} />
              <StatBox label="دروس تخصصی" value={catalog?.subjects.length} />
            </dl>
          </div>
        </section>

        {/* Exams */}
        <section id="exams" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <SectionHeading
            title="جدیدترین آزمون‌ها"
            description="آزمون‌های منتشرشده سامانه، آماده شرکت و تمرین"
            actions={
              <Button asChild variant="ghost" className="min-h-11">
                <Link to="/exams">
                  همه آزمون‌ها
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            }
          />
          {examsQuery.isLoading ? (
            <CardsLoading />
          ) : examsQuery.isError ? (
            <ErrorState error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />
          ) : exams.length === 0 ? (
            <EmptyState
              title="هنوز آزمونی منتشر نشده است"
              description="به‌محض انتشار اولین آزمون، در همین بخش نمایش داده می‌شود."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {exams.map((exam) => (
                <ExamCard key={exam.id} exam={exam} isAuthed={isAuthed} />
              ))}
            </div>
          )}
        </section>

        {/* Organizations */}
        <section id="organizations" className="scroll-mt-20 border-y bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <SectionHeading
              title="سازمان‌ها و بانک‌ها"
              description="سازمان‌هایی که آزمون‌های استخدامی آن‌ها در سامانه موجود است"
            />
            {catalogQuery.isLoading ? (
              <CardsLoading count={4} />
            ) : catalogQuery.isError ? (
              <ErrorState error={catalogQuery.error} onRetry={() => void catalogQuery.refetch()} />
            ) : (catalog?.organizations.length ?? 0) === 0 ? (
              <EmptyState
                icon={<Building2 className="size-8 text-muted-foreground" />}
                title="سازمانی ثبت نشده است"
                description="پس از افزودن سازمان‌ها توسط مدیر سامانه، اینجا نمایش داده می‌شوند."
              />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {catalog!.organizations.map((org) => (
                  <li
                    key={org.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border bg-card p-4"
                  >
                    {org.logo_url ? (
                      <img
                        src={org.logo_url}
                        alt={`نشان ${org.name}`}
                        loading="lazy"
                        className="size-8 shrink-0 rounded object-contain"
                      />
                    ) : (
                      <Building2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
                    )}
                    <span className="truncate text-sm font-medium">{org.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Categories */}
        <section id="categories" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <SectionHeading
            title="دسته‌بندی آزمون‌ها"
            description="بر اساس نوع و حوزه آزمون، مسیر تمرین خود را انتخاب کنید"
          />
          {catalogQuery.isLoading ? (
            <CardsLoading count={3} />
          ) : catalogQuery.isError ? (
            <ErrorState error={catalogQuery.error} onRetry={() => void catalogQuery.refetch()} />
          ) : categories.length === 0 ? (
            <EmptyState
              icon={<FolderTree className="size-8 text-muted-foreground" />}
              title="دسته‌بندی‌ای ثبت نشده است"
              description="پس از تعریف دسته‌بندی‌ها توسط مدیر سامانه، اینجا نمایش داده می‌شوند."
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to="/exams"
                    className="block rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40"
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                      <FolderTree className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      <p className="truncate font-medium text-foreground">{cat.name}</p>
                    </div>
                    <p className="num-fa mt-2 text-xs text-muted-foreground">
                      {formatNumber(cat.exam_count)} آزمون
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* How it works */}
        <section className="border-y bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <SectionHeading
              title="مراحل کار"
              description="از ثبت‌نام تا مشاهده کارنامه، تنها چهار گام"
              align="center"
            />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="rounded-2xl border bg-card p-5">
                  <div className="flex items-center gap-3">
                    <span className="num-fa grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                      {formatNumber(i + 1)}
                    </span>
                    <step.icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Benefits */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <SectionHeading
            title="مزایای سامانه"
            description="آنچه تمرین در همراه استخدام را اثربخش می‌کند"
            align="center"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((b) => (
              <article key={b.title} className="rounded-2xl border bg-card p-5">
                <b.icon className="mb-3 size-6 text-primary" aria-hidden="true" />
                <h3 className="font-semibold text-foreground">{b.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{b.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 border-y bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <SectionHeading
              title="طرح‌های اشتراک"
              description="برای دسترسی کامل به آزمون‌های ویژه، طرح مناسب خود را انتخاب کنید"
              align="center"
            />
            {plansQuery.isLoading ? (
              <CardsLoading count={3} />
            ) : plansQuery.isError ? (
              <ErrorState error={plansQuery.error} onRetry={() => void plansQuery.refetch()} />
            ) : plans.length === 0 ? (
              <EmptyState
                title="طرحی برای فروش تعریف نشده است"
                description="در حال حاضر می‌توانید از آزمون‌های رایگان سامانه استفاده کنید."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plans.map((plan, i) => (
                  <article
                    key={plan.id}
                    className={`flex flex-col rounded-2xl border bg-card p-6 ${
                      i === 1 ? "border-primary shadow-sm" : ""
                    }`}
                  >
                    {i === 1 && <Badge className="mb-3 w-fit">پیشنهاد ما</Badge>}
                    <h3 className="text-base font-bold text-foreground">{plan.title}</h3>
                    <p className="num-fa mt-3 text-2xl font-extrabold text-primary">
                      {formatPrice(plan.price)}
                    </p>
                    <p className="num-fa mt-1 text-sm text-muted-foreground">
                      {formatNumber(plan.duration_months)} ماه دسترسی
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                        دسترسی به آزمون‌های ویژه
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                        کارنامه و مرور تشریحی
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                        پشتیبانی سامانه
                      </li>
                    </ul>
                    <Button asChild className="mt-6 min-h-11 w-full">
                      <Link to={isAuthed ? "/subscription" : "/auth"}>
                        {isAuthed ? "خرید اشتراک" : "ثبت‌نام و خرید"}
                      </Link>
                    </Button>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-14">
          <SectionHeading
            title="سوالات متداول"
            description="پاسخ پرتکرارترین پرسش‌های داوطلبان"
            align="center"
          />
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((item, i) => (
              <AccordionItem key={item.q} value={`faq-${i}`}>
                <AccordionTrigger className="text-start text-sm font-semibold">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-7 text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* CTA */}
        <section className="border-t bg-primary/5">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-16 text-center">
            <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
              همین امروز آماده‌سازی را شروع کنید
            </h2>
            <p className="max-w-xl text-sm leading-7 text-muted-foreground">
              با ثبت‌نام رایگان به آزمون‌های سامانه دسترسی پیدا کنید، عملکرد خود را بسنجید و با
              اطمینان بیشتری در آزمون واقعی شرکت کنید.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="min-h-12">
                <Link
                  to={isAuthed ? "/exams" : "/auth"}
                  {...(isAuthed ? {} : { search: { tab: "signup" as const } })}
                >
                  {isAuthed ? "مشاهده آزمون‌ها" : "شروع رایگان"}
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="min-h-12">
                <a href="#faq">سوالات متداول</a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

function StatBox({ label, value }: { label: string; value?: number | undefined }) {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center">
      <dt className="order-2 mt-1 text-sm text-muted-foreground">{label}</dt>
      <dd className="num-fa text-3xl font-extrabold text-primary">
        {value == null ? "—" : formatNumber(value)}
      </dd>
    </div>
  );
}
