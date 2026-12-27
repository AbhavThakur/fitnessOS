/* Added to the service worker: shows reminders and opens the app when one is tapped. */

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() || {};
  } catch {
    // An unreadable message still has to show something
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "fitnessOS", {
      body: data.body || "",
      icon: "/pwa-192x192.png",
      badge: "/favicon.png",
      tag: "fitnessos-reminder",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((open) =>
        open.length > 0 ? open[0].focus() : self.clients.openWindow("/"),
      ),
  );
});
