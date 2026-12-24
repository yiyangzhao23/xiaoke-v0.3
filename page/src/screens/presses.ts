// The names of everything that can be pressed or chosen. The screens write them
// into the HTML; what each one does is in app, in the file of its concern.
import type { SlotName } from "../program/index.ts";

/** What can be pressed, or done with the keyboard. */
export type PressName =
  // the key and signing in
  | "login"
  | "login-cancel"
  | "key"
  | "key-cancel"
  | "other-key"
  | "top-up"
  | "topped-up"
  | "logout"
  // talking
  | "mic"
  | "mic-offer"
  | "try-mic"
  | "skip-voice"
  | "talk-start"
  | "talk-end"
  | "listen-toggle"
  | "send"
  | "offer"
  | "lines"
  | "mark"
  | "mark-text"
  | "try-voice"
  // the game and the camera
  | "play"
  | "play-auto"
  | "play-hold"
  | "play-type"
  | "play-stop"
  | "pause"
  | "resume"
  | "camera"
  // her hands, and what she waits for
  | "permit"
  | "act-yes"
  | "act-no"
  | "act-stop"
  | "wait-off"
  // the settings
  | "settings"
  | "settings-done"
  | "advanced"
  | "avatar-file"
  | "forget-ask"
  | "forget-not"
  | "forget"
  // questions, troubles and leaving
  | "escape"
  | "stay"
  | "fix"
  | "dismiss"
  | "guide-done"
  | "open-system"
  | "unblock"
  | "quit-ask"
  | "quit";

/** What can be chosen in the settings; it is pressed as "set-" and this. */
export type SetName =
  | "chatty"
  | "volume"
  | "microphone"
  | "place"
  | "talk"
  | "playTalk"
  | "hourCap"
  | "voice"
  | "learns"
  | "local"
  | `slot-${SlotName}`;

/** How the screens report a press. The name comes out of the HTML as text. */
export type Press = (what: string, value?: string) => void;
