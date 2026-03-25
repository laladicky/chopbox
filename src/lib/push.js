import { getFirebaseMessagingConfig, registerChopBoxServiceWorker } from "./pwa.js";

const FIREBASE_COMPAT_VERSION = "10.13.2";
let firebaseCompatPromise = null;
let messagingPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-chopbox-src="${src}"]`);

    if (existing?.dataset.loaded === "true") {
      resolve();
      return;
    }

    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.chopboxSrc = src;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    }, { once: true });
    script.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
    document.head.appendChild(script);
  });
}

async function ensureFirebaseCompat() {
  if (typeof window === "undefined") {
    throw new Error("Push notifications are only available in a browser.");
  }

  if (window.firebase?.messaging) {
    return window.firebase;
  }

  if (!firebaseCompatPromise) {
    firebaseCompatPromise = (async () => {
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_COMPAT_VERSION}/firebase-app-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_COMPAT_VERSION}/firebase-messaging-compat.js`);

      if (!window.firebase?.messaging) {
        throw new Error("Firebase Messaging could not be loaded.");
      }

      return window.firebase;
    })().catch((error) => {
      firebaseCompatPromise = null;
      throw error;
    });
  }

  return firebaseCompatPromise;
}

function ensureMessaging(firebaseNamespace, config) {
  if (!firebaseNamespace.apps?.length) {
    firebaseNamespace.initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      storageBucket: config.storageBucket,
      messagingSenderId: config.messagingSenderId,
      appId: config.appId,
    });
  }

  return firebaseNamespace.messaging();
}

export function isPushNotificationSupported() {
  return typeof window !== "undefined"
    && "Notification" in window
    && "serviceWorker" in navigator
    && "PushManager" in window;
}

export function getPushPermissionState() {
  if (!isPushNotificationSupported()) {
    return "unsupported";
  }

  return Notification.permission;
}

export async function getCurrentPushToken({ requestPermission = false } = {}) {
  if (!isPushNotificationSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const config = getFirebaseMessagingConfig();
  if (!config) {
    throw new Error("Push notifications are not configured for this deployment.");
  }

  if (Notification.permission === "denied") {
    throw new Error("Notifications are blocked in this browser. Enable them in browser settings to continue.");
  }

  let permission = Notification.permission;

  if (requestPermission && permission !== "granted") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") {
    return {
      token: "",
      permission,
    };
  }

  if (!messagingPromise) {
    messagingPromise = (async () => {
      const firebaseNamespace = await ensureFirebaseCompat();
      return ensureMessaging(firebaseNamespace, config);
    })().catch((error) => {
      messagingPromise = null;
      throw error;
    });
  }

  const registration = await registerChopBoxServiceWorker();
  if (!registration) {
    throw new Error("Service worker registration failed.");
  }

  const messaging = await messagingPromise;
  const token = await messaging.getToken({
    vapidKey: config.vapidKey,
    serviceWorkerRegistration: registration,
  });

  return {
    token: String(token ?? "").trim(),
    permission,
  };
}

export async function deleteCurrentPushToken() {
  if (!isPushNotificationSupported() || !getFirebaseMessagingConfig()) {
    return false;
  }

  try {
    const result = await getCurrentPushToken({ requestPermission: false });
    if (!result.token) {
      return false;
    }

    const messaging = await messagingPromise;
    return await messaging.deleteToken(result.token);
  } catch {
    return false;
  }
}
