import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import App from "./App.jsx";
import { currentAppIcon192, currentAppManifestPath, currentAppTitle } from "./lib/appConfig.js";
import { registerChopBoxServiceWorker, syncManifestHref } from "./lib/pwa.js";

document.title = currentAppTitle();

const faviconLink = document.querySelector("link[rel='icon']") ?? document.createElement("link");
const faviconHref = currentAppIcon192();
faviconLink.setAttribute("rel", "icon");
faviconLink.setAttribute("type", faviconHref.endsWith(".svg") ? "image/svg+xml" : "image/png");
faviconLink.setAttribute("href", faviconHref);

if (!faviconLink.parentNode) {
  document.head.appendChild(faviconLink);
}

const appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']") ?? document.createElement("link");
appleTouchIcon.setAttribute("rel", "apple-touch-icon");
appleTouchIcon.setAttribute("href", currentAppIcon192());

if (!appleTouchIcon.parentNode) {
  document.head.appendChild(appleTouchIcon);
}

const manifestLink = document.querySelector("link[rel='manifest']") ?? document.createElement("link");
manifestLink.setAttribute("rel", "manifest");
manifestLink.setAttribute("href", currentAppManifestPath());

if (!manifestLink.parentNode) {
  document.head.appendChild(manifestLink);
}

syncManifestHref(window.location.pathname, null);
registerChopBoxServiceWorker();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
