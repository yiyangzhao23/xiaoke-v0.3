// The stand-in's decision model: it finds every picture worth a word, and
// answers about the player's words as the check wants (needs, hinted, learns,
// better, all explained in fake-openrouter.mjs).
export function judged(body, { needs, hinted, learns, better }) {
  const say = (noul) => ({ type: "noul", noul });
  const words = String(JSON.parse(body).state.at(-1));
  const stop = /不要|算了|停/.test(words) ? 0.9 : 0.1;
  return {
    answers: {
      moment: say(0.95),
      stuck: say(0),
      busy: say(0),
      apart: say(0),
      needs: say(needs(words) ? 0.9 : 0.1),
      care: say(0),
      named: say(learns(words) ? 0.9 : 0),
      displeased: say(better(words) ? 0.9 : 0),
      promised: say(0),
      changes: say(stop),
      halts: say(stop),
      harm: say(0),
      mail: say(0),
      hint: say(hinted(words) ? 0.9 : 0.1),
    },
    usage: { cost: 0 },
  };
}
