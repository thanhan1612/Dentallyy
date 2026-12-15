export type ConflictCheck = "conflict" | "clear" | "unavailable";

export async function requestServerConflictCheck(input: {
  doctorId: string;
  date: string;
  time: string;
  durationMinutes: number;
  excludeId?: string;
}): Promise<ConflictCheck> {
  try {
    const response = await fetch("/api/appointments/conflicts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (response.status === 409) return "conflict";
    if (!response.ok) return "unavailable";
    return "clear";
  } catch {
    return "unavailable";
  }
}
