// What the program asks of the page: a picture, a look in her mirror, a line to be
// practised, and whether she may say something by herself.
import type { Look, Mirror, Practise, Tries } from "../program/index.ts";
import type { Shared } from "./shared.ts";
import { askedPicture, numbered, type Socket } from "./socket.ts";
import type { Turns } from "./turn/index.ts";

export type Asked = {
  /** A picture of the window or the player, by number: late ones are not mistaken. */
  look(m: Look): Promise<void>;
  /** She looks at herself, or tries a line where nobody sees it. */
  mirror(m: Mirror): Promise<void>;
  /** A movement that is being worked out: what her body makes of it. */
  practise(m: Practise): Promise<void>;
  /** She is seen trying a line, unless she is answering. */
  tries(m: Tries): void;
  /** She would like to say something by herself. line: one of her fixed lines. */
  urge(line: boolean): void;
};

/** speaks says whether the player is speaking. */
export function createAsked(
  { on, send, body }: Shared,
  binary: Socket["binary"],
  turns: Turns,
  speaks: () => boolean,
): Asked {
  const answering = () => {
    const turn = turns.now();
    return !!turn && !turn.done;
  };
  return {
    async look({ id, of, part, small }) {
      try {
        binary(askedPicture, numbered(id, await on.fresh(of, part, small)));
      } catch {
        send({ type: "looked", id });
      }
    },
    async mirror({ id, line }) {
      try {
        const her = body();
        if (!her) throw new Error("her body is not there");
        const { jpeg, cannot } = await her.picture(line || undefined);
        send({ type: "mirrored", id, jpeg, cannot: cannot.join("；") });
      } catch {
        send({ type: "mirrored", id });
      }
    },
    async practise({ id, line, program }) {
      const came = await body()?.practise({ line, program });
      send({
        ...{ type: "practised", id },
        came: came ?? { failed: "her body is not there" },
      });
    },
    tries({ line }) {
      // A line is an object: the program has read it.
      if (!answering()) body()?.tries(line as Record<string, unknown>);
    },
    // Not over the player's voice, nor while the player is writing to her. One of
    // her fixed lines answers something, so writing does not matter.
    urge(line) {
      if (speaks() || answering()) return;
      if (!line && !on.quiet()) return;
      send({ type: "remark", turn: turns.begin().n });
    },
  };
}
