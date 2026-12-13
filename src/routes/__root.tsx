import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import "../style.css";
import "../interface.css";
import "../mobile.css";
import { useEffect } from "react";
import { preloadOpening } from "../opening";
export const Route = createRootRoute({ component: Root });
function Root() {
  useEffect(() => {
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      const install = () => {
        void navigator.serviceWorker
          .register("/sw.js", { updateViaCache: "none" })
          .catch((error) => console.warn("Offline support unavailable", error));
      };
      if (document.readyState === "complete") install();
      else window.addEventListener("load", install, { once: true });
      return () => window.removeEventListener("load", install);
    }
  }, []);
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width,initial-scale=1,viewport-fit=cover"
        />
        <title>reMiniMilitia</title>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png" />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <meta name="theme-color" content="#041933" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="reMiniMilitia" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <HeadContent />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: preloadOpening }} />
        <Outlet />
        <div className="startup" role="status">
          <strong aria-hidden="true">
            <i>re</i>Mini<b>Militia</b>
          </strong>
          <div className="startup-art" aria-hidden="true" />
          <div className="loading-track" aria-hidden="true">
            <i />
          </div>
          <span>Loading</span>
        </div>
        <Scripts />
      </body>
    </html>
  );
}
