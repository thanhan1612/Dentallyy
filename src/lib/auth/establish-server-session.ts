import { account } from "@/appwrite-config/appwrite.config";

/** Asks Appwrite for a 15-minute JWT and stores it in an httpOnly cookie. */
export async function establishServerSession(): Promise<void> {
  const token = await account.createJWT();
  if (!token?.jwt) {
    throw new Error("Appwrite did not return a session token");
  }
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jwt: token.jwt }),
  });
  if (!response.ok) {
    throw new Error("Server rejected the Appwrite session");
  }
}

export async function clearServerSession(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" });
}
