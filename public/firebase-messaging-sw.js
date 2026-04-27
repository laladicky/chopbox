const params = new URL(self.location.href).searchParams;
const firebaseConfig = {
  apiKey: params.get("apiKey") || "",
  authDomain: params.get("authDomain") || "",
  projectId: params.get("projectId") || "",
  storageBucket: params.get("storageBucket") || "",
  messagingSenderId: params.get("messagingSenderId") || "",
  appId: params.get("appId") || "",
};

const hasFirebaseConfig = Object.values(firebaseConfig).every(Boolean);

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

if (hasFirebaseConfig) {
  importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js");
  importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js");

  firebase.initializeApp(firebaseConfig);

  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const notification = payload.notification || {};
    const data = payload.data || {};
    const title = notification.title || data.title || "ChopBox";

    self.registration.showNotification(title, {
      body: notification.body || data.body || "You have a new ChopBox update.",
      icon: "/chopbox-icon.svg",
      badge: "/chopbox-icon.svg",
      data: {
        url: data.url || payload.fcmOptions?.link || "/",
      },
    });
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil((async () => {
    const targetHref = new URL(targetUrl, self.location.origin).href;
    const windowClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const matchingClient = windowClients.find((client) => client.url === targetHref);

    if (matchingClient) {
      await matchingClient.focus();
      return;
    }

    await self.clients.openWindow(targetHref);
  })());
});
