import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import {
  findConflictingAppointments,
  appointmentToInterval,
} from "@/lib/appointments/overlap";
import { listDentistDayAppointments } from "@/lib/server/dentist-day-appointments";
import { verifyAppwriteJwt } from "@/lib/server/verify-appwrite-session";

export const runtime = "nodejs";

interface ConflictBody {
  doctorId?: unknown;
  date?: unknown;
  time?: unknown;
  durationMinutes?: unknown;
  excludeId?: unknown;
}

export async function POST(request: NextRequest) {
  const jwt = request.cookies.get(SESSION_COOKIE)?.value;
  const session = jwt ? await verifyAppwriteJwt(jwt) : { status: "invalid" as const };
  if (session.status !== "ok" || !jwt) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: ConflictBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const doctorId = typeof body.doctorId === "string" ? body.doctorId : "";
  const date = typeof body.date === "string" ? body.date : "";
  const time = typeof body.time === "string" ? body.time : "";
  const durationMinutes = Number(body.durationMinutes);
  const excludeId = typeof body.excludeId === "string" ? body.excludeId : undefined;

  if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return NextResponse.json({ error: "doctorId, date and time are required" }, { status: 400 });
  }
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || durationMinutes > 24 * 60) {
    return NextResponse.json({ error: "durationMinutes is invalid" }, { status: 400 });
  }

  try {
    const existing = await listDentistDayAppointments(jwt, doctorId, date);
    if (!existing) {
      return NextResponse.json({ error: "Could not read appointments" }, { status: 503 });
    }
    const conflicts = findConflictingAppointments(
      time,
      durationMinutes,
      existing.map(appointmentToInterval),
      excludeId
    );
    if (conflicts.length > 0) {
      return NextResponse.json(
        { conflict: true, error: "Khung giờ này trùng lịch hẹn khác của bác sĩ." },
        { status: 409 }
      );
    }
    return NextResponse.json({ conflict: false });
  } catch {
    return NextResponse.json({ error: "Could not check the schedule" }, { status: 503 });
  }
}
