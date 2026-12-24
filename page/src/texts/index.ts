// All that the player reads, by subject. No logic, and no HTML: that is in
// screens.
export { greet, login, meet, usual } from "./arrival.ts";
export { type BlockId, blocks } from "./blocks.ts";
export {
  confirm,
  lines,
  mark,
  money,
  permit,
  quit,
  recorded,
  talkWhilePlaying,
} from "./dialogs.ts";
export { type GuideId, forBrowser, guideButtons, guides } from "./guides.ts";
export {
  earlier,
  frame,
  game,
  hands,
  records,
  status,
  talk,
  title,
  waits,
} from "./home.ts";
export {
  type Notice,
  type NoticeId,
  dismiss,
  notices,
  understood,
} from "./notices.ts";
export { offers, said, tellMe } from "./said.ts";
export { camera, leaves, sees } from "./sees.ts";
export {
  keys,
  services,
  servicesFail,
  servicesFailOther,
  settings,
} from "./settings.ts";
