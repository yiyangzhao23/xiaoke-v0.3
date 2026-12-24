// The stand-in's chat: it notes what the request held, then streams her lines or
// one tool call as SSE. plan, looks, says and the rest are explained in
// fake-openrouter.mjs.
const textOf = (m) =>
  typeof m.content === "string"
    ? m.content
    : m.content.map((p) => p.text ?? "").join("");

export async function chat(body, res, options) {
  const { seeMs, plan, looks, says, cost, tokens } = options;
  const { calls, models, pictures, shown } = options;
  const { messages, model } = JSON.parse(body);
  models.push(model);
  const images = messages
    .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
    .filter((p) => p.type === "image_url");
  pictures.push(images.length > 0);
  shown.push(
    images.map(({ image_url: { url, detail } }) => ({
      jpeg: Buffer.from(url.split(",")[1], "base64"),
      detail,
    })),
  );
  // The player's own line: what the program says stands in brackets.
  const user = messages.findLast((m) => m.role === "user");
  const said = textOf(user)
    .replace(/（(程序|图|更早|此刻)([^（）]|（[^（）]*）)*）/g, "")
    .trim();
  const last = textOf(messages.at(-1));
  const rounds = Math.ceil((messages.length - messages.indexOf(user) - 1) / 2);
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const write = (delta) =>
    res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`);
  const call = (name, args) =>
    write({
      tool_calls: [
        {
          index: 0,
          id: `c${calls.length}`,
          function: { name, arguments: JSON.stringify(args) },
        },
      ],
    });
  if (images.length && seeMs.length)
    await new Promise((r) => setTimeout(r, seeMs.shift()));
  // What she does with the mouse: a list of moves, or what she says.
  const next = images.length > 0 && (await plan?.(said, rounds, last));
  // Or she looks: looks gives the arguments, or nothing.
  const eyes = looks?.(said, rounds, last);
  if (eyes) call("look", eyes);
  else if (next?.moves) call("computer", next);
  else {
    const answer =
      next?.say ??
      says?.(said, messages.map(textOf).join("\n")) ??
      (/点.?头/.test(said)
        ? '{"head":"nod x2","feel":"big"}\n好呀，我点点头。\n'
        : '{"mood":"warm"}\n你好呀，我是小可。今天想聊点什么？\n');
    for (let i = 0; i < answer.length; i += 12) {
      write({ content: answer.slice(i, i + 12) });
      await new Promise((r) => setTimeout(r, 40));
    }
  }
  if (cost)
    res.write(
      `data: ${JSON.stringify({ choices: [], usage: { ...tokens, cost } })}\n\n`,
    );
  res.end("data: [DONE]\n\n");
}
