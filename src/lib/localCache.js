/** Last loaded data and signed-in user, kept on the device so the app opens without a connection. */

const CACHE_NAME = "fitnessos-data";
const USER_KEY = "fitnessos_last_user";

const cacheUrl = (userId) => `/__data/${encodeURIComponent(userId)}`;

export function loadLastUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export function saveLastUser(user) {
  try {
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({ id: user.id, email: user.email }),
    );
  } catch {
    // Storage full or blocked: the app then simply needs a connection to open
  }
}

export async function loadCachedData(userId) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(cacheUrl(userId));
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

export async function saveCachedData(userId, data) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(cacheUrl(userId), new Response(JSON.stringify(data)));
  } catch {
    // Same as above
  }
}

export async function clearLocalAccount() {
  localStorage.removeItem(USER_KEY);
  try {
    await caches.delete(CACHE_NAME);
  } catch {
    // Cache storage is unavailable, so nothing was saved
  }
}
