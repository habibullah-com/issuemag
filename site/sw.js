/* issuemag.bd service worker: only for "new issue" notifications (no offline caching).
   The push carries no data; we ask /api/latest what to show. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  e.waitUntil(
    fetch("/api/latest", {cache: "no-store"}).then(r => r.json()).catch(() => ({}))
      .then(d => self.registration.showNotification(d.title || "ইস্যু — নতুন সংখ্যা", {
        body: d.body || "নতুন সংখ্যা প্রকাশিত হয়েছে। পড়ুন issuemag.bd-তে",
        icon: "/assets/brand/icon-512.png",
        badge: "/assets/brand/favicon-32.png",
        lang: "bn",
        tag: "issuemag-new",
        renotify: true,
        data: {url: d.url || "/"}
      }))
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for (const c of list) if (c.url.startsWith(self.location.origin) && "focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
