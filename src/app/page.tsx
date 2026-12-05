import Link from "next/link";
import { Camera, FileText, HandCoins, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const steps = [
  { icon: Camera, title: "Hantar bukti", body: "Gambar, video pendek dan nota suara — BM, English atau 中文." },
  { icon: FileText, title: "Laporan berjujukan", body: "AI menyenaraikan kerosakan dengan nombor bingkai. Anda sahkan setiap harga." },
  { icon: HandCoins, title: "Padanan bantuan", body: "Peraturan disemak tangan, dengan status dan sumber setiap skim." },
  { icon: ShieldCheck, title: "Daftar disahkan", body: "Dengan kebenaran anda, pegawai negeri boleh lihat dan hubungi anda." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-5 py-12">
      <section className="flex flex-col gap-4">
        <p className="text-sm font-medium text-primary">PulihKedai</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Laporan kerugian banjir untuk peniaga kecil, dalam 5 minit.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Flood-hit trader? Send photos, a short video and a voice note. Get an itemised, evidenced loss report and a
          list of aid schemes you may qualify for.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/new" className={cn(buttonVariants({ size: "lg" }), "h-11")}>
            Mula laporan / Start a report
          </Link>
          <Link href="/officer" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-11")}>
            Pegawai / Officer
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">Juga di Telegram — cari bot PulihKedai dan taip /start.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {steps.map(({ icon: Icon, title, body }) => (
          <Card key={title}>
            <CardContent className="flex gap-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-medium">{title}</h2>
                <p className="text-sm text-muted-foreground">{body}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <p className="text-xs text-muted-foreground">
        Nilai RM adalah draf yang disahkan oleh pemilik. Kelayakan bantuan adalah petunjuk sahaja — sahkan dengan
        agensi. Bukan penilaian rasmi.
      </p>
    </main>
  );
}
