import { Flag as FlagIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Flag, Lang } from "@/core/types";
import { flagText } from "@/lib/web-i18n";

// Flags are for officer review, not accusations: red outline badge, wording rebuilt in the viewer's language (never "fraud").
export function FlagBadges({ flags, lang, showDetail = false }: { flags: Flag[]; lang: Lang; showDetail?: boolean }) {
  if (!flags.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {flags.map((f, i) => {
        const detail = flagText(lang, f);
        return (
        <li key={`${f.kind}-${i}`}>
          <Badge
            variant="outline"
            title={detail}
            className="h-auto min-h-5 border-destructive/60 whitespace-normal text-destructive"
          >
            <FlagIcon className="size-3" aria-hidden />
            {showDetail ? detail : f.kind.replaceAll("_", " ")}
          </Badge>
        </li>
        );
      })}
    </ul>
  );
}
