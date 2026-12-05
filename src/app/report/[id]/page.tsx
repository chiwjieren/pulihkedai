import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ReportView } from "./report-view";

// Builder 1 owns this page (B1-5). Data comes from GET /api/reports/:id via src/lib/client.ts.
// cacheComponents: anything reading params/useParams must sit inside <Suspense>.
export default function ReportPage() {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-40" />}>
      <ReportView />
    </Suspense>
  );
}
