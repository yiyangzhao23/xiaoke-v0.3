// One microphone that is open: how it is opened and closed, and how one knows
// that it gives sound. Which one is opened is in search.ts, and when, in
// microphone.ts.
import { inputs, real } from "./devices.ts";

/** Why there is no microphone. */
export type Trouble = "gone" | "blocked" | "nothing";

/** 40 ms of sound, how loud it is, and when it came. */
export type Packet = readonly [samples: Int16Array, rms: number, at: number];

/** What the capture processor in worklet.js sends. */
type Captured = { pcm: Int16Array; level: number };

export type Line = {
  readonly stream: MediaStream;
  readonly track: MediaStreamTrack;
  readonly source: MediaStreamAudioSourceNode;
  readonly node: AudioWorkletNode;
  name: string;
  id: string;
  readonly openedAt: number;
  firstAt: number; // its first sound, also zeros; 0: none yet
  packetAt: number; // the last one
  soundAt: number; // the last that was not all zeros
  mutedAt?: number;
  suspected: boolean; // opened because of zeros
  early: Packet[]; // what came before it was in use
};

export type LineEvents = {
  packet(l: Line, samples: Int16Array, rms: number): void;
  ended(l: Line): void;
};

/** Opens the device with that id. Rejects like getUserMedia. */
export async function openLine(
  c: AudioContext,
  id: ConstrainDOMString,
  on: LineEvents,
): Promise<Line> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: id,
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  const track = stream.getAudioTracks()[0];
  const own = track.getSettings();
  const node = new AudioWorkletNode(c, "mic-capture", { numberOfOutputs: 0 });
  const source = c.createMediaStreamSource(stream);
  source.connect(node);
  const now = performance.now();
  const l: Line = {
    stream,
    track,
    source,
    node,
    id: own.deviceId ?? "",
    name: track.label,
    openedAt: now,
    firstAt: 0,
    packetAt: 0,
    soundAt: 0,
    mutedAt: track.muted ? now : undefined,
    suspected: false,
    early: [],
  };
  node.port.onmessage = ({ data }: MessageEvent<Captured>) =>
    on.packet(l, data.pcm, data.level);
  track.onended = () => on.ended(l);
  track.onmute = () => (l.mutedAt = performance.now());
  track.onunmute = () => (l.mutedAt = undefined);
  // It is listened to first and its name is looked up after that: the player
  // may be speaking already.
  const all = real(await inputs());
  const it =
    all.find((d) => d.deviceId === own.deviceId) ??
    all.find((d) => !!own.groupId && d.groupId === own.groupId);
  l.id = it?.deviceId ?? l.id;
  l.name = it?.label || l.name;
  return l;
}

/** Ends it. Nothing more is heard from it. */
export function closeLine(l?: Line): void {
  if (!l) return;
  l.track.onended = l.track.onmute = l.track.onunmute = null;
  l.node.port.onmessage = null;
  l.source.disconnect();
  l.node.disconnect();
  for (const t of l.stream.getTracks()) t.stop();
}

/** Whether sound comes from it at this moment, also zeros. */
export const delivers = (l: Line): boolean =>
  l.track.readyState === "live" &&
  !l.mutedAt &&
  performance.now() - l.packetAt < 500;
