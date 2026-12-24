// Her room as checks/hand.mjs sees and moves it: its clock, where things and
// she are, and dragging with the mouse. Nothing here says what is right.
import { wait } from "../lib/time.mjs";

// page is her open page, standing still: here time goes only with go().
export async function roomOf(page) {
  await page.evaluate(() => {
    window.clock = performance.now();
    window.go = (seconds) => {
      const { stage } = window.__xiaoke.body();
      for (let i = 0; i < seconds * 30; i++)
        stage.update((window.clock += 1000 / 30));
    };
    window.go(2);
  });
  // Lets so many seconds pass in her room.
  const go = (seconds) => page.evaluate((s) => window.go(s), seconds);
  // Where all of her is in the room, bone by bone.
  await page.evaluate(() => {
    window.whole = () => {
      const { camera, model } = window.__xiaoke.body().stage;
      model.scene.updateWorldMatrix(true, true);
      return Object.keys(model.humanoid.humanBones).map((name) =>
        model.humanoid
          .getRawBoneNode(name)
          .getWorldPosition(camera.position.clone())
          .toArray(),
      );
    };
    // How far her trunk comes in the next moment, in centimetres. What she
    // does by herself is slow.
    window.stirs = () => {
      const { camera, model } = window.__xiaoke.body().stage;
      const trunk = () =>
        ["head", "upperChest", "hips"].map((name) =>
          model.humanoid
            .getRawBoneNode(name)
            .getWorldPosition(camera.position.clone()),
        );
      const was = trunk();
      let most = 0;
      for (let i = 0; i < 12; i++) {
        window.go(1 / 30);
        trunk().forEach((p, k) => {
          most = Math.max(most, 100 * p.distanceTo(was[k]));
        });
      }
      return most;
    };
  });

  // Where something is in the window: a thing by its id, or a bone of hers.
  const seen = (name) =>
    page.evaluate((name) => {
      const body = window.__xiaoke.body();
      const { camera, model } = body.stage;
      const at = camera.position.clone();
      const thing = body.test.things().find((t) => t.id === name);
      if (thing) at.set(...thing.at);
      else {
        model.scene.updateWorldMatrix(true, true);
        model.humanoid.getRawBoneNode(name).getWorldPosition(at);
      }
      camera.updateMatrixWorld();
      at.project(camera);
      return [((at.x + 1) / 2) * innerWidth, ((1 - at.y) / 2) * innerHeight];
    }, name);
  // What the two functions above say.
  const whole = () => page.evaluate(() => window.whole());
  const stirs = () => page.evaluate(() => window.stirs());
  const thing = (id) =>
    page.evaluate(
      (id) =>
        window.__xiaoke
          .body()
          .test.things()
          .find((t) => t.id === id),
      id,
    );
  // What the page's hand is over: "thing", or "" for nothing it can take.
  const hand = () =>
    page.evaluate(() => document.querySelector(".stage").dataset.hand);
  // From which side she is seen, in degrees.
  const side = () =>
    page.evaluate(() => {
      window.go(1);
      const { x, z } = window.__xiaoke.body().stage.camera.position;
      return (Math.atan2(x, z) * 180) / Math.PI;
    });
  // From one place to another in so many steps, with the clock of her room going
  // along.
  const drag = async (
    from,
    to,
    { steps = 6, ms = 16, button = "left" } = {},
  ) => {
    await page.mouse.move(...from);
    await page.mouse.down({ button });
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(
        from[0] + ((to[0] - from[0]) * i) / steps,
        from[1] + ((to[1] - from[1]) * i) / steps,
      );
      await go(1 / 30);
      await wait(ms);
    }
  };

  return { go, seen, whole, stirs, thing, hand, side, drag };
}
