self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function readFirebaseConfig() {
  const params = new URL(self.location.href).searchParams;
  const apiKey = params.get("apiKey");
  const authDomain = params.get("authDomain");
  const projectId = params.get("projectId");
  const storageBucket = params.get("storageBucket");
  const messagingSenderId = params.get("messagingSenderId");
  const appId = params.get("appId");

  if (!apiKey || !projectId || !messagingSenderId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}

function notificationOptionsFromPayload(payload) {
  const notification = payload?.notification ?? {};
  const data = payload?.data ?? {};

  return {
    body: notification.body || data.body || "Open ChopBox to continue.",
    icon: data.icon || "/icons/chopbox-icon-192.png",
    badge: data.badge || "/icons/chopbox-icon-192.png",
    tag: data.tag || "chopbox-update",
    data: {
      url: data.url || "/",
    },
  };
}

try {
  const firebaseConfig = readFirebaseConfig();

  if (firebaseConfig) {
    importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js");
    importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js");

    firebase.initializeApp(firebaseConfig);
    const messaging = firebase.messaging();

    messaging.onBackgroundMessage((payload) => {
      const title = payload?.notification?.title || payload?.data?.title || "ChopBox";
      self.registration.showNotification(title, notificationOptionsFromPayload(payload));
    });
  }
} catch (error) {
  console.error("ChopBox service worker push init failed", error);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/";

  event.waitUntil((async () => {
    const allClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const matchingClient = allClients.find((client) => {
      try {
        return new URL(client.url).origin === self.location.origin;
      } catch {
        return false;
      }
    });

    if (matchingClient && "focus" in matchingClient) {
      await matchingClient.navigate(targetUrl);
      return matchingClient.focus();
    }

    if (clients.openWindow) {
      return clients.openWindow(targetUrl);
    }

    return undefined;
  })());
});
