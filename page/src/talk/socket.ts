// The one line to the program on this computer: messages as JSON in both
// directions, and numbered bytes for sound and pictures. What a message means is in
// handlers.ts.
import type { FromPage, ToPage } from "../program/index.ts";

/** Numbers that stand for a picture, in place of a turn; the program has the same. */
export const smallPicture = 0xffffffff;
export const askedPicture = 0xfffffffd;

export type SocketEvents = {
  opened(): void;
  /** taken: another page has her now. meant: this page closed it. */
  closed(taken: boolean, meant: boolean): void;
  message(m: ToPage): void;
  /** Her voice. */
  sound(bytes: ArrayBuffer): void;
};

export type Socket = {
  /** Opens it. take: also if another page has her. */
  connect(take?: boolean): void;
  close(): void;
  /** Says something to the program. Without a connection it is lost. */
  send(m: FromPage): void;
  /** Sound of a turn, or a picture. */
  binary(n: number, bytes: Uint8Array): void;
};

/** A number, then the bytes. */
export function numbered(
  n: number,
  bytes: Uint8Array,
): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(4 + bytes.length);
  new DataView(buf.buffer).setUint32(0, n, true);
  buf.set(bytes, 4);
  return buf;
}

/** The line to the program that served this page. It is open after connect. */
export function createSocket(on: SocketEvents): Socket {
  let ws: WebSocket | undefined;
  let closing = false;
  return {
    connect(take = false) {
      closing = false;
      const s = new WebSocket(
        `ws://${location.host}/api/voice${take ? "?take=1" : ""}`,
      );
      ws = s;
      s.binaryType = "arraybuffer";
      s.onopen = on.opened;
      s.onclose = ({ code }) => {
        if (s === ws) on.closed(code === 4001, closing);
      };
      s.onmessage = ({ data }: MessageEvent<ArrayBuffer | string>) => {
        if (data instanceof ArrayBuffer) on.sound(data);
        else on.message(JSON.parse(data));
      };
    },
    close() {
      closing = true;
      ws?.close();
    },
    send(m) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    },
    binary(n, bytes) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(numbered(n, bytes));
    },
  };
}
