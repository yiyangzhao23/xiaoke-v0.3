// The screens: they draw a View and report what was pressed. What the View is
// and what a press does is decided in app.
export type { Press, PressName, SetName } from "./presses.ts";
export { statusOf, talking } from "./status.ts";
export { type UI, createUI } from "./ui.ts";
export type { Confirm, Line, Settings, View } from "./view.ts";
