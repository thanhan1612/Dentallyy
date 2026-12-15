import { Query } from "appwrite";
import {
  relatesToDentist,
  type AppointmentRecord,
} from "@/lib/appointments/overlap";

function endpoint() {
  return process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT?.replace(/\/$/, "") ?? "";
}

async function listDocuments(jwt: string, queries: string[]): Promise<{ documents: AppointmentRecord[]; total: number } | null> {
  const databaseId = process.env.NEXT_PUBLIC_DATABASE_ID;
  const collectionId = process.env.NEXT_PUBLIC_APPOINTMENT_COLLECTION;
  const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
  const base = endpoint();
  if (!databaseId || !collectionId || !project || !base) return null;

  const url = new URL(`${base}/databases/${databaseId}/collections/${collectionId}/documents`);
  for (const query of queries) url.searchParams.append("queries[]", query);

  const response = await fetch(url, {
    headers: {
      "X-Appwrite-Project": project,
      "X-Appwrite-JWT": jwt,
      "X-Appwrite-Response-Format": "1.6.0",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { documents?: AppointmentRecord[]; total?: number };
  return { documents: body.documents ?? [], total: body.total ?? 0 };
}

/**
 * Appointments for one dentist on one calendar day, using the caller's session.
 * Falls back to a date-only query when the relationship filter is rejected.
 */
export async function listDentistDayAppointments(
  jwt: string,
  doctorId: string,
  date: string
): Promise<AppointmentRecord[] | null> {
  const page = async (withDoctor: boolean) => {
    const collected: AppointmentRecord[] = [];
    let offset = 0;
    let total = Number.POSITIVE_INFINITY;
    while (collected.length < total && offset < 500) {
      const queries = [
        Query.equal("appointment_date", date),
        Query.limit(100),
        Query.offset(offset),
      ];
      if (withDoctor) queries.push(Query.equal("staffManagement", doctorId));
      const batch = await listDocuments(jwt, queries);
      if (!batch) return null;
      collected.push(...batch.documents);
      total = batch.total;
      if (batch.documents.length === 0) break;
      offset += batch.documents.length;
    }
    return collected.filter((record) => relatesToDentist(record.staffManagement, doctorId));
  };

  const filtered = await page(true);
  if (filtered) return filtered;
  return page(false);
}
