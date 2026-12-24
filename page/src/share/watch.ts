// Seeing the player's game and the player: the browser's own window sharing,
// with one small picture about every second and a large one whenever she looks,
// and the camera, of which a picture is taken only when the program asks.
// Pictures go only to the program on this computer and are never stored. When
// she looks is decided in app/game.
/** Something that she can look at, until it is stopped. */
export type Watch = {
  // The browser's name for the window; often it holds the system's number.
  label: string;
  stream: MediaStream;
  // What is there now, or a part of it in full resolution: left, top, right,
  // bottom in thousandths. small: to go along with what the player says.
  fresh(part?: number[], small?: boolean): Promise<Uint8Array>;
  stop(): void;
};

const smallWide = 640,
  largeWide = 1280,
  faceWide = 512,
  // The decision model refuses a picture with a side of 262 or less.
  leastSide = 300,
  // One message to the program may be 1 MB.
  mostBytes = 900_000;

/** The window that the player chooses. Rejects like getDisplayMedia when the player cancels or the system refuses. */
export async function watchWindow(
  small: (jpeg: Uint8Array) => void,
  ended: () => void,
): Promise<Watch> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: "window", frameRate: { ideal: 2, max: 5 } },
    audio: false,
    monitorTypeSurfaces: "exclude",
    selfBrowserSurface: "exclude",
    surfaceSwitching: "exclude",
  } as DisplayMediaStreamOptions);
  return watch(stream, ended, small);
}

/**
 * The player's camera. Rejects like getUserMedia: NotAllowedError,
 * NotFoundError, or NotReadableError when another program has the camera.
 */
export async function watchCamera(ended: () => void): Promise<Watch> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  const seen = await watch(stream, ended);
  // The first pictures of a camera are often dark.
  await new Promise((r) => setTimeout(r, 700));
  return seen;
}

async function watch(
  stream: MediaStream,
  ended: () => void,
  small?: (jpeg: Uint8Array) => void,
): Promise<Watch> {
  const track = stream.getVideoTracks()[0];
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  let working = false;
  async function jpeg(
    wide: number,
    quality: number,
    [l = 0, t = 0, r = 1000, b = 1000]: number[] = [],
  ) {
    const [x, y] = [
      (l * video.videoWidth) / 1000,
      (t * video.videoHeight) / 1000,
    ];
    const wx = Math.max(1, ((r - l) * video.videoWidth) / 1000),
      hy = Math.max(1, ((b - t) * video.videoHeight) / 1000);
    const least = leastSide * Math.max(1, wx / hy);
    const w = Math.round(Math.max(Math.min(wide, wx), least));
    const canvas = new OffscreenCanvas(
      w,
      Math.max(1, Math.round((w * hy) / wx)),
    );
    canvas
      .getContext("2d")
      ?.drawImage(video, x, y, wx, hy, 0, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
    return new Uint8Array(await blob.arrayBuffer());
  }
  const timer = setInterval(async () => {
    if (!small || working || !video.videoWidth) return;
    working = true;
    try {
      const s = await jpeg(smallWide, 0.7);
      if (track.readyState !== "live") return;
      small(s);
    } finally {
      working = false;
    }
  }, 1000);
  const fresh = async (part?: number[], small = false) => {
    if (track.readyState !== "live" || !video.videoWidth)
      throw new Error("no picture");
    if (small) return jpeg(faceWide, 0.75);
    for (const quality of [0.85, 0.6, 0.35]) {
      const b = await jpeg(largeWide, quality, part);
      if (b.length <= mostBytes) return b;
    }
    throw new Error("the picture is too large");
  };
  const stop = () => {
    clearInterval(timer);
    track.onended = null;
    track.stop();
    video.srcObject = null;
  };
  track.onended = () => {
    stop();
    ended();
  };
  return { label: track.label, stream, fresh, stop };
}
