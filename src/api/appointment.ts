import { database } from "@/appwrite-config/appwrite.config";
import { ID, Query } from "appwrite";
import { relatesToDentist, type AppointmentRecord } from "@/lib/appointments/overlap";

async function listAppointmentPages(filtersFor: (offset: number) => string[]) {
  const documents: AppointmentRecord[] = [];
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;
  while (documents.length < total && offset < 500) {
    const response = await database.listDocuments(
      process.env.NEXT_PUBLIC_DATABASE_ID!,
      process.env.NEXT_PUBLIC_APPOINTMENT_COLLECTION!,
      filtersFor(offset)
    );
    documents.push(...(response.documents as unknown as AppointmentRecord[]));
    total = response.total;
    if (response.documents.length === 0) break;
    offset += response.documents.length;
  }
  return documents;
}

export const appointmentService = {
  fetchAppointmentDocuments: async (query?: any, limit?: number, offset?: number) => {
    const filters = [Query.limit(limit || 20), Query.offset(offset || 0)];
    if (query && query.fieldId && query.value !== undefined) {
      filters.push(Query.equal(query.fieldId, query.value));
    }
    const response = await database.listDocuments(
      process.env.NEXT_PUBLIC_DATABASE_ID!,
      process.env.NEXT_PUBLIC_APPOINTMENT_COLLECTION!,
      filters
    );
    return {
      data: response.documents,
      total: response.total,
    };
  },

  updateAppointmentDocuments: async (id: string, data: any) => {
    const response = await database.updateDocument(process.env.NEXT_PUBLIC_DATABASE_ID!, process.env.NEXT_PUBLIC_APPOINTMENT_COLLECTION!, id, data);
    return response.document;
  },

  createAppointmentDocuments: async (data: any) => {
    const response = await database.createDocument(process.env.NEXT_PUBLIC_DATABASE_ID!, process.env.NEXT_PUBLIC_APPOINTMENT_COLLECTION!, ID.unique(), data);
    return response.document;
  },

  getAppointmentById: async (id: string) => {
    return database.getDocument(
      process.env.NEXT_PUBLIC_DATABASE_ID!,
      process.env.NEXT_PUBLIC_APPOINTMENT_COLLECTION!,
      id
    );
  },

  /**
   * Every appointment for one dentist on one day (paginated), not the first
   * global page of 20. If the relationship filter is rejected, fall back to
   * the date and then to a wider list, and filter in memory.
   */
  fetchAppointmentsForSchedule: async (doctorId: string, date: string) => {
    const byDoctor = (offset: number) => [
      Query.equal("appointment_date", date),
      Query.equal("staffManagement", doctorId),
      Query.limit(100),
      Query.offset(offset),
    ];
    const byDate = (offset: number) => [
      Query.equal("appointment_date", date),
      Query.limit(100),
      Query.offset(offset),
    ];

    try {
      const documents = await listAppointmentPages(byDoctor);
      return documents.filter((record) => relatesToDentist(record.staffManagement, doctorId));
    } catch (doctorQueryError) {
      console.error("Dentist schedule query failed, retrying by date", doctorQueryError);
    }

    try {
      const documents = await listAppointmentPages(byDate);
      return documents.filter((record) => relatesToDentist(record.staffManagement, doctorId));
    } catch (dateQueryError) {
      console.error("Date schedule query failed, retrying unfiltered", dateQueryError);
    }

    const broad = await appointmentService.fetchAppointmentDocuments(undefined, 200);
    return (broad.data as AppointmentRecord[]).filter((record) => {
      return String(record.appointment_date ?? "").slice(0, 10) === date
        && relatesToDentist(record.staffManagement, doctorId);
    });
  },
};
