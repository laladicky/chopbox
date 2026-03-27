import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import favicon32 from "./assets/branding/chopbox-icon-32.png";
import { registerChopBoxServiceWorker, syncManifestHref } from "./lib/pwa.js";
import "./styles.css";

document.title = "ChopBox | Never skip a meal again";

const faviconLink = document.querySelector("link[rel='icon']") ?? document.createElement("link");
faviconLink.setAttribute("rel", "icon");
faviconLink.setAttribute("type", "image/png");
faviconLink.setAttribute("href", favicon32);

if (!faviconLink.parentNode) {
  document.head.appendChild(faviconLink);
}

syncManifestHref(window.location.pathname, null);
registerChopBoxServiceWorker();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
