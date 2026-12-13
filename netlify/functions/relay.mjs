// This endpoint only serves peers authorized to read the entire occupied seat.
// Firebase rules permit that read for the room host and that seat's owner.
export const config = {
  rateLimit: { windowLimit: 24, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
const database =
  "https://reminimilitia-default-rtdb.asia-southeast1.firebasedatabase.app";
export default async function relay(request, context) {
  const fail = (status) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return fail(405);
  const token = process.env.TURNIX_API_TOKEN;
  if (!token) return fail(503);
  const authorization = request.headers.get("authorization") ?? "";
  if (!/^Bearer [\w.-]{20,4096}$/.test(authorization)) return fail(401);
  const { code, seat } = (await request.json().catch(() => null)) ?? {};
  if (
    typeof code !== "string" ||
    !/^[A-Z2-9]{5}$/.test(code) ||
    !Number.isInteger(seat) ||
    seat < 1 ||
    seat > 5
  )
    return fail(400);
  const signal = AbortSignal.timeout(4200);
  try {
    const url = new URL(
      database + "/rooms/" + code + "/seats/" + seat + ".json",
    );
    url.searchParams.set("auth", authorization.slice(7));
    const check = await fetch(url, { signal, redirect: "error" });
    if (!check.ok || !(await check.json())?.uid) return fail(403);
    const response = await fetch("https://turnix.io/api/v1/credentials/ice", {
      method: "POST",
      signal,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...(context.ip ? { "X-TURN-CLIENT-IP": context.ip } : {}),
      },
      body: JSON.stringify({ ttl: 3600 }),
    });
    if (!response.ok) return fail(response.status === 429 ? 429 : 503);
    const { iceServers } = await response.json();
    const servers = iceServers
      .filter((s) => s.username && s.credential)
      .map(({ urls, username, credential }) => ({
        urls: []
          .concat(urls)
          .filter((u) =>
            /^turns?:[\w.-]+\.turnix\.io:\d+(\?transport=(udp|tcp))?$/i.test(u),
          ),
        username,
        credential,
      }))
      .filter((s) => s.urls.length);
    if (!servers.length) return fail(503);
    return Response.json(
      { iceServers: servers },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return fail(503);
  }
}
