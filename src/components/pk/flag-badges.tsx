import { Flag as FlagIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Flag } from "@/core/types";

// Flags are for officer review, not accusations: red outline badge, wording from the server (never "fraud").
export function FlagBadges({ flags, showDetail = false }: { flags: Flag[]; showDetail?: boolean }) {
  if (!flags.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {flags.map((f, i) => (
        <li key={`${f.kind}-${i}`}>
          <Badge
            variant="outline"
            title={f.detail}
            className="h-auto min-h-5 border-destructive/60 whitespace-normal text-destructive"
          >
            <FlagIcon className="size-3" aria-hidden />
            {showDetail ? f.detail : f.kind.replaceAll("_", " ")}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
