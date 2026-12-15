export interface VerifiedAppwriteUser {
  id: string;
  email?: string;
  name?: string;
}

export type SessionCheck =
  | { status: "ok"; user: VerifiedAppwriteUser }
  | { status: "invalid" }
  | { status: "unreachable" };

/**
 * Confirms an Appwrite user JWT by calling Appwrite from this server.
 * The OpenAI key is never involved; the JWT is the user's own credential.
 */
export async function verifyAppwriteJwt(jwt: string): Promise<SessionCheck> {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT?.replace(/\/$/, "");
  const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
  if (!endpoint || !project || !jwt) return { status: "invalid" };

  try {
    const response = await fetch(`${endpoint}/account`, {
      headers: {
        "X-Appwrite-Project": project,
        "X-Appwrite-JWT": jwt,
        "X-Appwrite-Response-Format": "1.6.0",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (response.status === 401 || response.status === 403) return { status: "invalid" };
    if (!response.ok) return { status: "unreachable" };
    const user = (await response.json()) as { $id?: string; email?: string; name?: string };
    if (!user.$id) return { status: "invalid" };
    return { status: "ok", user: { id: user.$id, email: user.email, name: user.name } };
  } catch {
    return { status: "unreachable" };
  }
}
