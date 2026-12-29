// What the voice is given for the words on the page.
//
// Some old spellings are right to read and wrong to hear: a voice says "o’er" as "oh er"
// and "shew" as "shoo". The page keeps them; the voice gets the word a person would say.
//
// Every change is one word for one word, so the word being said can still be marked on
// the page. Text with none of these comes back untouched, so audio already made for it
// is still the audio that's played.

const like = (was: string, now: string) =>
  was[0] === was[0].toUpperCase() && /[a-z]/i.test(was[0]) ? now[0].toUpperCase() + now.slice(1) : now;

const RULES: [RegExp, (was: string, ...parts: string[]) => string][] = [
  // o’er, o’ercame, o’ershadowed
  [/\bo[’']er(?=[a-z]*\b)/gi, (was) => like(was, "over")],
  // shew, shewed, sheweth, shewn, foreshewed
  [/\b(fore)?shew(?=(?:s|n|ed|est|edst|eth|ing|ings|er|bread)?\b)/gi, (was, fore) => like(was, `${fore ? "fore" : ""}show`)],
  // cleans’d, work’d: never "I’d" or "he’d"
  [/\b(?!(?:he|she|we|you|they|it|who|that|there|how|what|where)[’'])([a-z]{2,})[’']d\b/gi, (_, stem) => `${stem}ed`],
  // ’tis, ’twas: a curly mark in front reads as the end of a quotation
  [/(^|[\s(“—])[’‘](?=t(?:is|was|were|will)\b)/gi, (_, before) => `${before}'`],
  [/æ/g, () => "ae"],
  [/Æ/g, () => "Ae"],
  [/œ/g, () => "oe"],
];

/** The words to say for the words on the page. */
export function asSpoken(text: string): string {
  return RULES.reduce((said, [old, now]) => said.replace(old, now), text);
}
