export class UserError extends Error {}

type Deps = {
  loadFitbitToken: () => Promise<string | null>;
  revokeGoogle: (token: string) => Promise<unknown>;
  removeUser: () => Promise<void>;
};

export async function runDelete(body: { confirm?: unknown }, deps: Deps) {
  if (body.confirm !== "DELETE")
    throw new UserError("Type DELETE to remove your account.");
  // Google being unreachable must not stop someone from leaving
  try {
    const token = await deps.loadFitbitToken();
    if (token) await deps.revokeGoogle(token);
  } catch (err) {
    console.error("delete-account: Google access not removed:", err);
  }
  // Every table refers to the user with ON DELETE CASCADE, so this removes all rows
  await deps.removeUser();
  return { deleted: true };
}
