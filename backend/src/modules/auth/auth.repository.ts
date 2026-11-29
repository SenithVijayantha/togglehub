import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  refreshSessions,
  users,
  type NewRefreshSession,
  type NewUser,
} from "../../db/schema";

const publicUserFields = {
  id: users.id,
  name: users.name,
  email: users.email,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

/**
 * Inserts a user and selects only the public profile fields.
 * @param user - User data with a normalized email and a precomputed password hash.
 * @returns The public profile, or `undefined` if the email is already registered.
 */
export async function createUser(user: NewUser) {
  const [created] = await db
    .insert(users)
    .values(user)
    .onConflictDoNothing({ target: users.email })
    .returning(publicUserFields);
  return created;
}

/**
 * Looks up the credentials needed for password verification.
 * @param email - The normalized email address.
 * @returns The user ID and password hash, or `undefined` if the email is unknown.
 */
export async function findCredentials(email: string) {
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return user;
}

/**
 * Looks up a user's public profile.
 * @param id - The user's UUID.
 * @returns The public profile, or `undefined` if the user does not exist.
 */
export async function findPublicUser(id: string) {
  const [user] = await db
    .select(publicUserFields)
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return user;
}

/**
 * Persists the first refresh session in a new session family.
 * @param session - Session data containing the token hash, user, family, and expiration.
 */
export async function createRefreshSession(session: NewRefreshSession) {
  await db.insert(refreshSessions).values(session);
}

/**
 * Rotates or revokes a refresh session in a transaction serialized by session family.
 * Reusing a revoked token before expiration also revokes any active token in that family.
 * @param tokenHash - The hash of the presented refresh token.
 * @param replacementHash - The hash of the replacement token. Omit it to revoke the family.
 * @returns The user ID and original expiration after a successful rotation, or `undefined` otherwise.
 */
export async function changeRefreshSession(
  tokenHash: string,
  replacementHash?: string,
) {
  return db.transaction(
    async (tx) => {
      const lookup = () =>
        tx.query.refreshSessions.findFirst({
          where: eq(refreshSessions.tokenHash, tokenHash),
        });
      // Find out WHICH family to lock.
      const knownSession = await lookup();
      if (!knownSession) return;

      // Serialize rotation and logout across all tokens in a family, including old ones.
      await tx.execute(
        // prevents multiple transactions from simultaneously modifying refresh tokens belonging to the same session family.
        sql`select pg_advisory_xact_lock(hashtextextended(${knownSession.familyId}, 0))`,
      );

      // Find out the CURRENT state of the token after lock released.
      const session = await lookup();

      const now = new Date();
      if (!session || session.expiresAt <= now) return;

      if (session.revokedAt || !replacementHash) {
        await tx
          .update(refreshSessions)
          .set({ revokedAt: now })
          .where(
            and(
              eq(refreshSessions.familyId, session.familyId),
              isNull(refreshSessions.revokedAt),
            ),
          );
        // Returning from the transaction callback allows PostgreSQL to commit the revocation changes.
        // If you threw an error here instead, the transaction would roll back, undoing the family revocation.
        return;
      }

    // Revoke the current token
      await tx
        .update(refreshSessions)
        .set({ revokedAt: now })
        .where(eq(refreshSessions.id, session.id));

    // Insert the replacement token
      await tx.insert(refreshSessions).values({
        userId: session.userId,
        familyId: session.familyId,
        tokenHash: replacementHash,
        expiresAt: session.expiresAt,
      });
      return { userId: session.userId, expiresAt: session.expiresAt };
    },
    { isolationLevel: "read committed" },
  );
}
