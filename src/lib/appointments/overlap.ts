/** Appointments without a stored duration occupy one hourly slot. */
export const DEFAULT_APPOINTMENT_MINUTES = 60;

const NON_BLOCKING_STATUSES = new Set(["cancel", "cancelled", "canceled"]);

export interface AppointmentIntervalInput {
  id?: string;
  /** "HH:mm" or "HH:mm-HH:mm". */
  time?: string | null;
  durationMinutes?: number | null;
  status?: string | null;
}

export interface AppointmentRecord {
  $id?: string;
  appointment_date?: string | null;
  appointment_time_range?: string | null;
  status?: string | null;
  services?:
    | { duration?: number | string | null }
    | Array<{ duration?: number | string | null }>
    | string
    | null;
  staffManagement?: unknown;
}

/** Minutes from midnight, or null when the clock value is not usable. */
export function parseClockToMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function durationFromTimeField(time: string, explicit?: number | null): number {
  if (explicit != null && Number.isFinite(explicit) && explicit > 0) return explicit;
  const [startRaw, endRaw] = time.split("-");
  if (endRaw) {
    const start = parseClockToMinutes(startRaw);
    const end = parseClockToMinutes(endRaw);
    if (start != null && end != null && end > start) return end - start;
  }
  return DEFAULT_APPOINTMENT_MINUTES;
}

/** Half-open intervals: a slot ending at 09:00 does not overlap one starting at 09:00. */
export function intervalsOverlap(
  startA: number,
  durationA: number,
  startB: number,
  durationB: number
): boolean {
  return startA < startB + durationB && startB < startA + durationA;
}

export function isNonBlockingStatus(status?: string | null): boolean {
  return !!status && NON_BLOCKING_STATUSES.has(status);
}

export function findConflictingAppointments<T extends AppointmentIntervalInput>(
  candidateTime: string,
  candidateDurationMinutes: number,
  existing: T[],
  excludeId?: string
): T[] {
  const start = parseClockToMinutes(candidateTime);
  if (start == null) return [];
  const duration =
    candidateDurationMinutes > 0 ? candidateDurationMinutes : DEFAULT_APPOINTMENT_MINUTES;

  return existing.filter((appointment) => {
    if (excludeId && appointment.id && appointment.id === excludeId) return false;
    if (isNonBlockingStatus(appointment.status)) return false;
    if (!appointment.time) return false;
    const otherStart = parseClockToMinutes(appointment.time);
    if (otherStart == null) return false;
    const otherDuration = durationFromTimeField(appointment.time, appointment.durationMinutes);
    return intervalsOverlap(start, duration, otherStart, otherDuration);
  });
}

export function appointmentToInterval(record: AppointmentRecord): AppointmentIntervalInput {
  const services = record.services;
  const service = Array.isArray(services) ? services[0] : services;
  const raw =
    service && typeof service === "object" ? Number(service.duration) : Number.NaN;
  return {
    id: record.$id,
    time: record.appointment_time_range ?? null,
    durationMinutes: Number.isFinite(raw) && raw > 0 ? raw : null,
    status: record.status ?? null,
  };
}

/** Relationship fields come back as an id, a document, or a list of either. */
export function relatesToDentist(staff: unknown, doctorId: string): boolean {
  if (!doctorId || staff == null) return false;
  if (typeof staff === "string") return staff === doctorId;
  if (Array.isArray(staff)) return staff.some((item) => relatesToDentist(item, doctorId));
  if (typeof staff === "object" && "$id" in staff) {
    return (staff as { $id?: string }).$id === doctorId;
  }
  return false;
}
