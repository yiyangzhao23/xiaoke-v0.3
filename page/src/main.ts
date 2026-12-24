// The page begins here. What it does is in app, what it shows in screens, what
// she is in avatar, and how they talk in talk.
import { start } from "./app/index.ts";

const root = document.getElementById("app");
if (!root) throw new Error("index.html has no place for the page");
await start(root);
