import { describe, expect, it } from "vitest";
import {
  appointmentToInterval,
  findConflictingAppointments,
  intervalsOverlap,
  relatesToDentist,
} from "./overlap";

const at = (
  time: string,
  durationMinutes: number | null,
  extras: { id?: string; status?: string } = {}
) => ({
  id: extras.id,
  time,
  durationMinutes,
  status: extras.status ?? "waiting",
});

describe("intervalsOverlap", () => {
  it("treats back-to-back slots as free", () => {
    expect(intervalsOverlap(8 * 60, 60, 9 * 60, 60)).toBe(false);
  });

  it("detects a partial overlap", () => {
    expect(intervalsOverlap(8 * 60, 90, 9 * 60, 60)).toBe(true);
  });
});

describe("findConflictingAppointments", () => {
  it("blocks the same clock time", () => {
    const conflicts = findConflictingAppointments("09:00", 60, [at("09:00", 60)]);
    expect(conflicts).toHaveLength(1);
  });

  it("blocks a later slot covered by a longer visit", () => {
    const conflicts = findConflictingAppointments("09:00", 60, [at("08:00", 90)]);
    expect(conflicts).toHaveLength(1);
  });

  it("leaves the next hour free when the visit is shorter than an hour", () => {
    const conflicts = findConflictingAppointments("09:00", 60, [at("08:00", 30)]);
    expect(conflicts).toHaveLength(0);
  });

  it("ignores cancelled appointments and the appointment being edited", () => {
    const existing = [
      at("09:00", 60, { status: "cancel" }),
      at("09:00", 60, { id: "current", status: "confirm" }),
    ];
    expect(findConflictingAppointments("09:00", 60, existing, "current")).toHaveLength(0);
  });

  it("defaults a missing duration to 60 minutes", () => {
    expect(findConflictingAppointments("09:00", 60, [at("08:30", null)])).toHaveLength(1);
    expect(findConflictingAppointments("10:00", 60, [at("08:30", null)])).toHaveLength(0);
  });

  it("reads a stored time range when duration is missing", () => {
    expect(findConflictingAppointments("09:00", 30, [at("08:00-09:30", null)])).toHaveLength(1);
    expect(findConflictingAppointments("09:30", 30, [at("08:00-09:30", null)])).toHaveLength(0);
  });

  it("returns no conflicts for an unusable candidate time", () => {
    expect(findConflictingAppointments("morning", 60, [at("09:00", 60)])).toHaveLength(0);
  });
});

describe("appointmentToInterval", () => {
  it("reads duration from a service list or a single service", () => {
    expect(
      appointmentToInterval({
        $id: "a1",
        appointment_time_range: "10:00",
        status: "waiting",
        services: [{ duration: "45" }],
      })
    ).toEqual({
      id: "a1",
      time: "10:00",
      durationMinutes: 45,
      status: "waiting",
    });

    expect(
      appointmentToInterval({
        appointment_time_range: "11:00",
        services: { duration: 30 },
      }).durationMinutes
    ).toBe(30);
  });
});

describe("relatesToDentist", () => {
  it("matches an id, a document, or a list of either", () => {
    expect(relatesToDentist("doc-1", "doc-1")).toBe(true);
    expect(relatesToDentist({ $id: "doc-1" }, "doc-1")).toBe(true);
    expect(relatesToDentist(["other", { $id: "doc-1" }], "doc-1")).toBe(true);
    expect(relatesToDentist({ $id: "doc-2" }, "doc-1")).toBe(false);
    expect(relatesToDentist(null, "doc-1")).toBe(false);
  });
});
