import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import favicon32 from "./assets/branding/chopbox-icon-32.png";
import "./styles.css";

document.title = "ChopBox";

const faviconLink = document.querySelector("link[rel='icon']") ?? document.createElement("link");
faviconLink.setAttribute("rel", "icon");
faviconLink.setAttribute("type", "image/png");
faviconLink.setAttribute("href", favicon32);

if (!faviconLink.parentNode) {
  document.head.appendChild(faviconLink);
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
