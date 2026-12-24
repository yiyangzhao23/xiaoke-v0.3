// The developer's panel. Load it with `import()`: a player never needs it.
import type { Panel } from "../program/index.ts";

export { openPanel } from "./panel.ts";
export type { Now } from "./seen.ts";
/** What the program tells the panel. */
export type Told = Panel;
