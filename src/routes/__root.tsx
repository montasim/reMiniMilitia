import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import "../style.css";
import "../interface.css";
import { preloadOpening } from "../opening";
export const Route = createRootRoute({ component: Root });
function Root() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width,initial-scale=1,viewport-fit=cover"
        />
        <title>reMiniMilitia</title>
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
