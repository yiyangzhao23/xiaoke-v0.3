// What a press, a choice or the button of a notice does stands in tables: a
// name, and a function. Each part of the app has the entries of its own
// concern, and press.ts and troubles/notices.ts join them.
import type { PressName, SetName } from "../screens/index.ts";
import type { NoticeId } from "../texts/index.ts";

/** What these buttons do. The value is what the button or its form carries. */
export type Presses<Name extends PressName> = Readonly<
  Record<Name, (value?: string) => void>
>;
/** What these choices of the settings do, with the value that was chosen. */
export type Sets<Name extends SetName> = Readonly<
  Record<Name, (value: string) => void>
>;
/** What the button does under each of these notices. */
export type Fixes<Name extends NoticeId> = Readonly<Record<Name, () => void>>;
