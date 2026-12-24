// The room in words: what she is told of it once, and where in it she is. All of
// it is worked out from the room's file; nothing here knows any thing by name.
import { away, beside, holder, type Room, type Thing } from "./room.ts";

const close = 0.6; // metres between the edges of two things that go together

const between = (a: Thing, b: Thing) =>
  Math.min(
    away(a, b.at[0], b.at[2]) - Math.min(b.size[0], b.size[2]) / 2,
    away(b, a.at[0], a.at[2]) - Math.min(a.size[0], a.size[2]) / 2,
  );
function good(t: Thing) {
  const uses = [
    t.sit && "能坐",
    t.top !== undefined && "能放东西",
    t.hold && "能拿",
  ].filter(Boolean);
  return t.name + (uses.length ? `（${uses.join("、")}）` : "");
}

// Each thing once, by the name she can use for it, with what lies on it and what
// it stands beside. No left and right: the player looks from every side.
export function describeRoom({ name, floor, things }: Room): string {
  const room = { things };
  const standing = things.filter((t) => !holder(room, t));
  const all = standing.map((t, i) => {
    const on = things.filter((o) => holder(room, o) === t).map(good);
    const by = standing
      .slice(0, i)
      .filter((o) => between(o, t) < close)
      .map((o) => o.name);
    return (
      good(t) +
      (by.length ? `，挨着${by.join("和")}` : "") +
      (on.length ? `，上面有${on.join("、")}` : "")
    );
  });
  return `${name}，宽${floor.wide}米，深${floor.deep}米。${all.length ? `里面有：${all.join("；")}。` : "里面是空的。"}`;
}

// Where in the room a point is, to go before how she stands or sits: "桌子旁边",
// or "地毯上" with nothing beside her.
export function whereIn({ floor, things }: Room, x: number, z: number): string {
  let near: Thing | undefined;
  let least = close;
  for (const t of things) {
    const d = away(t, x, z);
    // What hangs on a wall counts, such as a window; a cup on the table does not.
    if (d < least && beside(t) && !holder({ things }, t))
      [near, least] = [t, d];
  }
  if (near) return `${near.name}旁边`;
  const under = things.find((t) => !beside(t) && away(t, x, z) === 0);
  if (under) return `${under.name}上`;
  const off = Math.max(Math.abs(x) / floor.wide, Math.abs(z) / floor.deep);
  return off < 0.25 ? "中间" : off > 0.4 ? "边上" : "";
}
