"use client";

import Link from "next/link";
import { Camera, FileText, HandCoins, ShieldCheck } from "lucide-react";
import { LangToggle } from "@/components/pk/lang-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLang } from "@/lib/use-lang";
import { tr, type WebKey } from "@/lib/web-i18n";
import { cn } from "@/lib/utils";

const STEPS: { icon: typeof Camera; t: WebKey; b: WebKey }[] = [
  { icon: Camera, t: "home.s1.t", b: "home.s1.b" },
  { icon: FileText, t: "home.s2.t", b: "home.s2.b" },
  { icon: HandCoins, t: "home.s3.t", b: "home.s3.b" },
  { icon: ShieldCheck, t: "home.s4.t", b: "home.s4.b" },
];

export function HomeContent() {
  const [lang, setLang] = useLang("ms");
  const t = (k: WebKey) => tr(lang, k);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-5 py-8 sm:py-12">
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-primary">PulihKedai</p>
          <LangToggle lang={lang} onChange={setLang} />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("home.title")}</h1>
        <p className="max-w-2xl text-muted-foreground">{t("home.intro")}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/new" className={cn(buttonVariants({ size: "lg" }), "h-11")}>
            {t("home.start")}
          </Link>
          <Link href="/officer" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-11")}>
            {t("home.officer")}
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">{t("home.telegram")}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {STEPS.map(({ icon: Icon, t: title, b }) => (
          <Card key={title}>
            <CardContent className="flex gap-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-medium">{t(title)}</h2>
                <p className="text-sm text-muted-foreground">{t(b)}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <p className="text-xs text-muted-foreground">{t("home.disclaimer")}</p>
    </main>
  );
}
