import { cookies } from "next/headers";

export type User = { email: string };

// Connect real sign-in here: return the verified, lowercase email of the signed-in
// person, and only for PCC staff, because published reports are open to every user
// this returns. Until then nobody is signed in on the deployed site, so reports
// can't be published or opened there.
export async function getCurrentUser(): Promise<User | null> {
  if (process.env.NODE_ENV !== "development") return null;
  // Local testing only: set this cookie to act as a different person.
  const devUser = (await cookies()).get("pcc-dev-user")?.value;
  return { email: devUser || "demo@localhost" };
}
