import { randomBytes, randomUUID } from "node:crypto";

/** Human-friendly report id, e.g. "PK-7F3A2". */
export function newReportId(): string {
  return "PK-" + randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
}

export function newId(prefix = ""): string {
  return prefix + randomUUID().replace(/-/g, "").slice(0, 16);
}
