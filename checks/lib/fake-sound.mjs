// The stand-in's voice, a 24 kHz PCM16 tone as long as the text, and its
// hearing, which only keeps the sound. She hears with the real recognizer on
// this computer; sound comes here only when the player fills in another service
// for that.
export async function speak(body, res, { secondsPerChar, ttsSpeed, leadMs }) {
  const { input: text } = JSON.parse(body);
  const n = Math.round(24000 * secondsPerChar * [...text].length);
  const lead = Math.round((24000 * leadMs) / 1000);
  const pcm = Buffer.alloc(2 * n);
  for (let i = 0; i < n; i++)
    pcm.writeInt16LE(
      i < lead
        ? 0
        : Math.round(
            6000 *
              Math.sin((2 * Math.PI * 220 * i) / 24000) *
              (0.6 + 0.4 * Math.sin(i / 1200)),
          ),
      2 * i,
    );
  res.writeHead(200, { "Content-Type": "audio/pcm;rate=24000" });
  for (let at = 0; at < pcm.length; at += 9600) {
    res.write(pcm.subarray(at, at + 9600));
    await new Promise((r) => setTimeout(r, ttsSpeed ? 200 / ttsSpeed : 2));
  }
  res.end();
}

// The samples of a recording that came as a form, or as OpenRouter wants it.
export function transcribe(raw, body) {
  const wav = body.startsWith("{")
    ? Buffer.from(JSON.parse(body).input_audio.data, "base64")
    : raw.subarray(raw.indexOf("RIFF"));
  return wav.subarray(44, 8 + wav.readUInt32LE(4));
}
