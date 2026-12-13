// Development only. Route SDP and ICE between local browsers, never game state.
import { WebSocketServer, WebSocket } from "ws";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { matchInfo, type MatchInfo } from "./src/invite.ts";
export function signal(server: Server) {
  const rooms = new Map<
    string,
    {
      seats: Map<number, WebSocket>;
      settings: MatchInfo;
      previews: Set<WebSocket>;
    }
  >();
  const hub = new WebSocketServer({ noServer: true, maxPayload: 32768 });
  server.on("upgrade", (req, sock, head) => {
    if (req.url != "/signal") return;
    if (
      !req.headers.origin ||
      new URL(req.headers.origin).host !== req.headers.host
    )
      return sock.destroy();
    hub.handleUpgrade(req, sock, head, (c) => hub.emit("connection", c, req));
  });
  hub.on("connection", (c) => {
    let code = "",
      id = -1;
    const send = (client: WebSocket, data: object) =>
      client.send(JSON.stringify(data));
    c.on("error", () => c.terminate());
    c.on("message", (raw) => {
      try {
        if (id === -2) return;
        let m = JSON.parse(raw.toString());
        if (id === -1) {
          if (m.preview) {
            id = -2;
            code = m.code;
            const room = rooms.get(code);
            send(c, { settings: room?.settings ?? null });
            if (room) room.previews.add(c);
            else c.close();
            return;
          }
          const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
          if (m.create) {
            const settings = matchInfo(m.settings);
            if (!settings) return c.close(4002, "Invalid match settings");
            do {
              code = Array.from(
                { length: 5 },
                () => alphabet[randomInt(alphabet.length)],
              ).join("");
            } while (rooms.has(code));
            rooms.set(code, {
              seats: new Map(),
              settings,
              previews: new Set(),
            });
          } else code = m.code;
          const room = rooms.get(code)?.seats;
          if (!room || room.size === 6)
            return c.close(4001, room ? "Room is full" : "Room not found");
          id = [0, 1, 2, 3, 4, 5].find((n) => !room.has(n))!;
          room.set(id, c);
          send(c, { id, code });
          if (id) send(room.get(0)!, { join: id });
          return;
        }
        const dest = rooms.get(code)?.seats.get(m.to);
        if (dest && (id === 0 || m.to === 0))
          send(dest, { from: id, sdp: m.sdp, ice: m.ice });
      } catch {
        c.close(4002, "Invalid signal");
      }
    });
    c.on("close", () => {
      const entry = rooms.get(code);
      if (id === -2) {
        entry?.previews.delete(c);
        return;
      }
      const room = entry?.seats;
      if (!room || room.get(id) !== c) return;
      room.delete(id);
      if (id === 0) {
        for (const preview of entry!.previews)
          preview.close(4003, "Host left the room");
        rooms.delete(code);
        for (const peer of room.values())
          peer.close(4003, "Host left the room");
      } else if (room.has(0)) send(room.get(0)!, { left: id });
    });
  });
}
