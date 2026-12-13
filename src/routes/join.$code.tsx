import { createFileRoute } from "@tanstack/react-router";
import { App } from "../App";
export const Route = createFileRoute("/join/$code")({ component: Join });
function Join() {
  return <App invite={Route.useParams().code} />;
}
