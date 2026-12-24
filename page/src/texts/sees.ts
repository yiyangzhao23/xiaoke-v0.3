// What each of the three levels means, for the player: when she speaks first,
// and which pictures leave this computer. It must stay true to
// internal/companion/gate.go, internal/mind/choose.go (without an answer from
// attention she looks), internal/world/notice.go, internal/world/judge.go and
// what the program does with a picture that she asks for.
const only = "她只看你选的那个窗口，画面不存下来。";
const when =
  "你跟她说话、请她动手，或者请她留意一件事、到点叫你的时候，她可能会把几张画面发给 AI 服务看";
const wrong = "她有时会看错，以你看到的为准。";
/** For the settings: what she sees, by how much she says by herself. */
export const sees = {
  quiet: `${only}${when}，别的时候不发。除了你请她叫你的事，她不会先开口。${wrong}`,
  normal: `${only}${when}，别的时候不发。你好几次回到同一个地方，她会问一句要不要帮忙。${wrong}`,
  chatty: `${only}${when}；画面有变化时也会发几张，自己找话说。${wrong}`,
} as const;
/** For the settings: when the player's camera is seen. */
export const camera =
  "摄像头只有你点了才开，再点一下就关，画面不存下来。开着的时候，刚打开那一下和你每次跟她说话，她会发几张给 AI 服务看，别的时候不发。";
/** The same as `sees`, before the first game, said by her. */
export const leaves = (level: keyof typeof sees): string =>
  `${only}${when}${level === "chatty" ? "；画面有变化时也会发" : ""}。`.replaceAll(
    "她",
    "我",
  );
