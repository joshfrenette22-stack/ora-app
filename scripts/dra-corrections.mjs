// Hand-verified fixes for OCR damage in the public-domain Douay–Rheims sources.
//
// Both upstream sources used by build-dra.mjs are scans of the 1899 American
// Edition, and both carry scattered OCR errors. The most visible one reached the
// app as a responsorial refrain: Psalm 103:8 read "The ford is compassionate and
// merciful" instead of "The Lord is compassionate and merciful".
//
// Each entry is an exact substring replacement scoped to a single verse, so the
// table is idempotent and reports anything that no longer matches (e.g. if an
// upstream source is corrected) instead of silently drifting.
//
// Run directly to patch the committed src/data/dra.json in place:
//   node scripts/dra-corrections.mjs
// build-dra.mjs applies the same table whenever it regenerates the file.
//
// NOTE: this table is not exhaustive, and can't be made so automatically. A
// corpus scan (rare tokens one edit away from a very common one) flags roughly
// 200 further OCR suspects that have not been verified against a printed edition
// yet, and it is blind by construction to substitutions that happen to land on a
// real word ("hurl" for "hurt"), which only a read-through catches. Only errors
// confirmed against the printed text belong here.

/** [book, chapter, verse, wrong, right] — `wrong` must occur exactly once in the verse. */
export const CORRECTIONS = [
  // ── The divine name ────────────────────────────────────────────────────────
  ["Psalm", 103, 8, "The ford is", "The Lord is"],
  ["Numbers", 8, 21, "in the sight of the Lard", "in the sight of the Lord"],
  ["Isaiah", 42, 10, "Sing ye to the Lora a new song", "Sing ye to the Lord a new song"],
  ["Genesis", 43, 14, "my almighty Bod", "my almighty God"],
  ["Jeremiah", 29, 8, "the Lord of hoses", "the Lord of hosts"],
  ["2 Maccabees", 11, 10, "a helper from Peaven, and the who shewed mercy", "a helper from heaven, and the Lord who shewed mercy"],

  // ── Proper names ───────────────────────────────────────────────────────────
  ["1 Samuel", 14, 12, "into the hands of I srael", "into the hands of Israel"],
  ["2 Chronicles", 25, 9, "the soldiers of Israeli and the man of God", "the soldiers of Israel? And the man of God"],
  ["Genesis", 28, 4, "the blessings of Abrabam", "the blessings of Abraham"],
  ["Genesis", 41, 52, "he named the second Epharaim", "he named the second Ephraim"],
  ["Genesis", 48, 17, "from Ephraims head", "from Ephraim's head"],
  ["Exodus", 29, 28, "fall to Aarons share", "fall to Aaron's share"],
  ["1 Samuel", 9, 3, "the asses of Cis, Sauls father", "the asses of Cis, Saul's father"],
  ["1 Samuel", 28, 5, "the army of the Plilistines", "the army of the Philistines"],
  ["2 Maccabees", 11, 8, "there appeared at Jerusatem", "there appeared at Jerusalem"],
  ["1 Chronicles", 12, 13, "Jerenias the tenth", "Jeremias the tenth"],
  ["Ezekiel", 1, 3, "the priest the son of Bud", "the priest the son of Buzi"],
  ["Joshua", 18, 18, "the stone of Been the son of Ruben", "the stone of Boen the son of Ruben"],

  // ── Ordinary words ─────────────────────────────────────────────────────────
  ["Genesis", 20, 4, "that is ignorant and justl", "that is ignorant and just?"],
  ["Genesis", 29, 34, "she called hi sname Levi", "she called his name Levi"],
  ["Genesis", 42, 28, "given me again, hehold it is in the sack", "given me again, behold it is in the sack"],
  ["Genesis", 42, 28, "And thye were astonished", "And they were astonished"],
  ["Genesis", 43, 27, "of whom uou told me", "of whom you told me"],
  ["Genesis", 43, 30, "made haste becouse his heart", "made haste because his heart"],
  ["Genesis", 44, 32, "Let me be tht proper servant", "Let me be thy proper servant"],
  ["Genesis", 45, 8, "lord of his whold house", "lord of his whole house"],
  ["Genesis", 45, 28, "Iwill go and see him", "I will go and see him"],
  ["Joshua", 14, 7, "I was forty Bears old", "I was forty years old"],
  ["Joshua", 14, 7, "sent me m from Cadesbarne", "sent me from Cadesbarne"],
  ["Judges", 20, 4, "Answered: I came into Gabaa", "He answered: I came into Gabaa"],
  ["2 Kings", 14, 2, "and nine and twenty gears he reigned", "and nine and twenty years he reigned"],
  ["Ezra", 10, 26, "Zacharias, annd Jehiel", "Zacharias, and Jehiel"],
  ["Esther", 6, 7, "Answered: The man whom the king", "He answered: The man whom the king"],
  ["Job", 2, 3, "that I sho uld afflict him", "that I should afflict him"],
  ["Psalm", 31, 2, "Iet me never be confounded", "let me never be confounded"],
  ["Psalm", 38, 19, "I will declare my inequity", "I will declare my iniquity"],
  ["Psalm", 76, 4, "the sword, and the battie", "the sword, and the battle"],
  ["Ecclesiastes", 3, 11, "man cannot flnd out", "man cannot find out"],
  ["Ecclesiastes", 5, 11, "whether he eat lttle or much", "whether he eat little or much"],
  ["Jeremiah", 7, 34, "and the coice of gladness", "and the voice of gladness"],
  ["Jeremiah", 13, 2, "a girdle accoding to the word", "a girdle according to the word"],
  ["Jeremiah", 22, 21, "in thy properity: and thoiu saidst", "in thy prosperity: and thou saidst"],
  ["Jeremiah", 23, 14, "the way of lying in the peophets", "the way of lying in the prophets"],
  ["Jeremiah", 23, 38, "Say not, Tne burden of the Lord", "Say not, The burden of the Lord"],
  ["Jeremiah", 24, 5, "into the land oif the Chaldeans", "into the land of the Chaldeans"],
  ["Jeremiah", 48, 28, "and be ye Iike the dove", "and be ye like the dove"],
  ["Ezekiel", 4, 13, "the children of Israel Beat their bread", "the children of Israel eat their bread"],
  ["Hosea", 1, 7, "and Iwill not save them", "and I will not save them"],
  ["Nehemiah", 6, 11, "Should such a man as I Bee?", "Should such a man as I flee?"],
  ["Mark", 2, 16, "said to his disiples", "said to his disciples"],
  ["Mark", 2, 18, "And the disiples of John", "And the disciples of John"],
  ["Mark", 3, 31, "his mother and his bretheren came", "his mother and his brethren came"],
  ["Luke", 5, 12, "when he was ina certain city", "when he was in a certain city"],
  ["Acts", 9, 2, "if he found any men and wemen", "if he found any men and women"],

  // ── Verses restored by build-dra.mjs's placeholder repair ──────────────────
  // wldeh is OCR of the same edition and has its own slips. The Isaiah 5:4 entry
  // restores a sentence that both sources dropped; it is the only entry here that
  // adds text rather than fixing a misread word.
  ["Isaiah", 5, 2, "it broutht forth wild grapes", "it brought forth wild grapes"],
  ["Isaiah", 5, 4, "that I have not done to it?", "that I have not done to it? Was it that I looked that it should bring forth grapes, and it hath brought forth wild grapes?"],
  ["Isaiah", 5, 5, "shew you wnat I will do", "shew you what I will do"],
  ["Isaiah", 25, 9, "be joyfull in his salvation", "be joyful in his salvation"],
  ["John", 15, 6, "and case him into the fire, and be burneth", "and cast him into the fire, and he burneth"],
  ["Romans", 9, 8, "of God; buy they, that are", "of God; but they, that are"],

  // Substitutions that land on a real English word, so the rare-token scan below
  // can't see them — these turn up only by reading. This one was live in the
  // Sunday readings for Ordinary Time Week 24.
  ["Sirach", 28, 2, "if he hath hurl thee", "if he hath hurt thee"],
  // ── Verses read at Mass in the 2027 Lectionary ─────────────────────────────
  // Found by comparing every verse in src/data/lectionary.json with a second copy of the
  // same edition (scrollmapper/bible_databases, DRC) and keeping only plain scan errors.
  ["Mark", 13, 35, "Watch ye therefor, (for you", "Watch ye therefore, (for you"],
  ["Isaiah", 11, 4, "the earth: land he shall", "the earth: and he shall"],
  ["Psalm", 72, 7, "be taken sway", "be taken away"],
  ["Psalm", 118, 27, "of the alter", "of the altar"],
  ["Isaiah", 30, 19, "thy cry, se soon as", "thy cry, as soon as"],
  ["Isaiah", 30, 19, "as he shell hear, he", "as he shall hear, he"],
  ["Isaiah", 30, 24, "eat mingled pro vender as it", "eat mingled provender as it"],
  ["Isaiah", 30, 26, "shall be se the light", "shall be as the light"],
  ["Isaiah", 30, 18, "waiteth that be may have", "waiteth that he may have"],
  ["Psalm", 98, 1, "the Lord anew canticle: because", "the Lord a new canticle: because"],
  ["Ephesians", 1, 3, "Blessed by the God", "Blessed be the God"],
  ["Isaiah", 41, 15, "saw: thou shall thrash the", "saw: thou shalt thrash the"],
  ["Isaiah", 41, 18, "the high bills, and fountains", "the high hills, and fountains"],
  ["Numbers", 24, 3, "whose eye ire stopped up", "whose eye is stopped up"],
  ["Numbers", 24, 7, "be taken awry", "be taken away"],
  ["Luke", 1, 11, "of the alter of incense", "of the altar of incense"],
  ["Isaiah", 9, 4, "oppressor thou best overcome, as", "oppressor thou hast overcome, as"],
  ["Isaiah", 9, 4, "day of Median", "day of Madian"],
  ["Isaiah", 52, 8, "voice, they shah praise together", "voice, they shall praise together"],
  ["Isaiah", 52, 8, "shall convert Sion", "shall convert Sion."],
  ["Psalm", 98, 6, "sound of comet. Make a", "sound of cornet. Make a"],
  ["Psalm", 31, 8, "For thou best regarded my", "For thou hast regarded my"],
  ["Genesis", 15, 5, "And he thought him forth", "And he brought him forth"],
  ["Psalm", 124, 7, "of the followers. The snare", "of the fowlers. The snare"],
  ["Isaiah", 60, 4, "thy sons shah come from", "thy sons shall come from"],
  ["Mark", 1, 10, "out of he water, he", "out of the water, he"],
  ["Isaiah", 55, 2, "is not breed, and your", "is not bread, and your"],
  ["Isaiah", 55, 3, "soul shall lire, and I", "soul shall live, and I"],
  ["Psalm", 8, 5, "thou visitest hi", "thou visitest him"],
  ["Psalm", 78, 8, "a perverse end exasperating generation", "a perverse and exasperating generation"],
  ["Mark", 4, 16, "word, immediately recieve it with", "word, immediately receive it with"],
  ["Hebrews", 11, 38, "and in caved of the", "and in caves of the"],
  ["Isaiah", 58, 2, "to day, sad desire to", "to day, and desire to"],
  ["Isaiah", 58, 8, "thy face, end the glory", "thy face, and the glory"],
  ["Psalm", 138, 3, "me: thou shall multiply strength", "me: thou shalt multiply strength"],
  ["Matthew", 23, 10, "one is you master, Christ", "one is your master, Christ"],
  ["Jeremiah", 18, 20, "thy sight, so speak good", "thy sight, to speak good"],
  ["Luke", 16, 25, "and likewise Lazareth evil things", "and likewise Lazarus evil things"],
  ["Genesis", 37, 12, "their father's docks", "their father's flocks"],
  ["Genesis", 37, 18, "afar off, be- fore he came", "afar off, before he came"],
  ["Genesis", 37, 21, "their hands, end said", "their hands, and said"],
  ["2 Kings", 5, 4, "thus said tile girl from", "thus said the girl from"],
  ["2 Kings", 5, 5, "of Syria sad to him", "of Syria said to him"],
  ["2 Kings", 5, 5, "gold, and tell changes of", "gold, and ten changes of"],
  ["2 Kings", 5, 9, "came with Iris horses and", "came with his horses and"],
  ["2 Kings", 5, 10, "health, and thee shalt be", "health, and thou shalt be"],
  ["2 Kings", 5, 11, "he would hare come out", "he would have come out"],
  ["2 Kings", 5, 11, "standing would hare invoked the", "standing would have invoked the"],
  ["2 Kings", 5, 13, "thou shalt he clean", "thou shalt be clean"],
  ["2 Kings", 5, 15, "his train, be came, and", "his train, he came, and"],
  ["Luke", 18, 14, "justified rather that the other", "justified rather than the other"],
  ["John", 9, 17, "hath opened they eyes? And", "hath opened thy eyes? And"],
  ["Isaiah", 65, 17, "and they shell not come", "and they shall not come"],
  ["Isaiah", 65, 18, "a rejoicing, end the people", "a rejoicing, and the people"],
  ["Exodus", 32, 13, "give to you seed, and", "give to your seed, and"],
  ["Daniel", 13, 39, "the doors be leaped out", "the doors he leaped out"],
  ["Daniel", 13, 50, "shew it as: seeing God", "shew it us: seeing God"],
  ["Numbers", 21, 5, "against God end Moses, they", "against God and Moses, they"],
  ["Genesis", 17, 3, "Abram tell flat on", "Abram fell flat on"],
  ["Genesis", 17, 7, "between thy sad after thee", "between thy seed after thee"],
  ["Mark", 14, 30, "twice, thou shall deny me", "twice, thou shalt deny me"],
  ["Mark", 14, 39, "A going away", "And going away"],
  ["Mark", 14, 47, "An one of", "And one of"],
  ["Mark", 15, 17, "And they clothe him with", "And they clothed him with"],
  ["Psalm", 71, 15, "have not knows learning", "have not known learning"],
  ["Isaiah", 61, 3, "to glorify hint", "to glorify him"],
  ["Isaiah", 53, 8, "is cut oh out of", "is cut off out of"],
  ["John", 18, 17, "this man's disciples? He saith", "this man's disciple? He saith"],
  ["John", 18, 21, "Why asketh thou me", "Why askest thou me"],
  ["Psalm", 16, 10, "nor wilt then give thy", "nor wilt thou give thy"],
  ["Exodus", 14, 26, "Stretch forth they hand over", "Stretch forth thy hand over"],
  ["Isaiah", 54, 6, "in spirit, end se a wife", "in spirit, and as a wife"],
  ["Psalm", 118, 16, "Lord hath exulted me: the", "Lord hath exalted me: the"],
  ["Acts", 2, 26, "glad, and any tongue hath", "glad, and my tongue hath"],
  ["Acts", 3, 10, "at the Beartiful gate of", "at the Beautiful gate of"],
  ["Luke", 24, 28, "they drew night to the", "they drew nigh to the"],
  ["Acts", 5, 17, "the high prist rising up", "the high priest rising up"],
  ["Psalm", 119, 26, "heard me: tech me thy", "heard me: teach me thy"],
  ["Psalm", 66, 7, "provoke him he exalted in", "provoke him be exalted in"],
  ["Acts", 9, 11, "is called Stait, and seek", "is called Strait, and seek"],
  ["Acts", 8, 28, "sitting in this chariot, and", "sitting in his chariot, and"],
  ["John", 17, 11, "whom thou has given me", "whom thou hast given me"],
  ["Sirach", 5, 4, "sinned, and whet harm hath", "sinned, and what harm hath"],
  ["Mark", 9, 30, "taught his disciple, and said", "taught his disciples, and said"],
  ["Mark", 9, 43, "Where there worm dieth", "Where their worm dieth"],
  ["Mark", 9, 47, "Where the worm dieth", "Where their worm dieth"],
  ["Mark", 10, 9, "together, let not man put", "together, let no man put"],
  ["Hebrews", 9, 15, "of those trangressions, which were", "of those transgressions, which were"],
  ["Psalm", 112, 7, "shall not hear the evil", "shall not fear the evil"],
  ["Matthew", 5, 9, "Blesses are the", "Blessed are the"],
  ["Matthew", 5, 31, "been said, Whoseoever shall put", "been said, Whosoever shall put"],
  ["Genesis", 12, 1, "out of they father's house", "out of thy father's house"],
  ["Matthew", 7, 3, "Any why seest", "And why seest"],
  ["Genesis", 15, 7, "Chaldees, to gibe thee this", "Chaldees, to give thee this"],
  ["Psalm", 139, 2, "thou hast know my sitting", "thou hast known my sitting"],
  ["Genesis", 17, 16, "and he shell become nations", "and he shall become nations"],
  ["Genesis", 17, 22, "had left oil speaking with", "had left off speaking with"],
  ["Matthew", 8, 6, "and is grieviously tormented", "and is grievously tormented"],
  ["Genesis", 44, 18, "Juda coming hearer, said boldly", "Juda coming nearer, said boldly"],
  ["Genesis", 45, 3, "brethren could no answer him", "brethren could not answer him"],
  ["Genesis", 50, 22, "son of Ma-nasses were born", "son of Manasses were born"],
  ["2 Kings", 4, 42, "firstfruits, twenty leaves of barley", "firstfruits, twenty loaves of barley"],
  ["2 Kings", 4, 44, "So he fief it before", "So he set it before"],
  ["Psalm", 84, 2, "Lord of host", "Lord of hosts"],
  ["Leviticus", 23, 11, "up the shed before the", "up the sheaf before the"],
  ["Leviticus", 23, 16, "unto the marrow after the", "unto the morrow after the"],
  ["Numbers", 11, 5, "remember the Ash that we", "remember the fish that we"],
  ["Numbers", 14, 29, "fin the wilderness", "In the wilderness"],
  ["Matthew", 15, 22, "daughter is grieviously troubled by", "daughter is grievously troubled by"],
  ["Numbers", 20, 11, "struck the rook twice with", "struck the rock twice with"],
  ["1 Kings", 19, 5, "himself down, end slept in", "himself down, and slept in"],
  ["Matthew", 17, 23, "they that recieved the didrachmas", "they that received the didrachmas"],
  ["Joshua", 24, 29, "son of Null the servant", "son of Nun the servant"],
  ["Revelation", 12, 3, "on his head seven diadems", "on his heads seven diadems"],
  ["Matthew", 19, 17, "him: Why asketh thou me", "him: Why askest thou me"],
  ["Judges", 6, 14, "strength, and then shalt deliver", "strength, and thou shalt deliver"],
  ["Psalm", 21, 3, "heart's desire: end hast not", "heart's desire: and hast not"],
  ["Psalm", 98, 7, "the world end they that", "the world and they that"],
  ["Ezra", 1, 3, "is in Jndert, and build", "is in Judea, and build"],
  ["Ezra", 1, 4, "all the restin all places", "all the rest in all places"],
  ["Zechariah", 8, 23, "fast the shirt of one", "fast the skirt of one"],
  ["Nehemiah", 8, 1, "as one mall to the", "as one man to the"],
  ["Nehemiah", 8, 7, "the law: end the people", "the law: and the people"],
  ["Jonah", 1, 5, "them: and Jones went down", "them: and Jonas went down"],
  ["Luke", 11, 51, "between the alter and the", "between the altar and the"],
  ["Romans", 6, 12, "Let no sin therefore", "Let not sin therefore"],
  ["Luke", 13, 7, "Cut it done therefore: why", "Cut it down therefore: why"],
  ["Luke", 14, 29, "not able ti finish it", "not able to finish it"],
  ["Luke", 17, 24, "as the lightening that lighteneth", "as the lightning that lighteneth"],
  ["Luke", 17, 35, "shall be keft", "shall be left"],
  ["Psalm", 119, 150, "off from the law", "off from thy law"],
  ["2 Maccabees", 6, 30, "I suffer grevious pains in", "I suffer grievous pains in"],
  ["2 Maccabees", 7, 27, "womb, and save thee suck", "womb, and gave thee suck"],
  ["1 Maccabees", 6, 6, "and that thy were grown", "and that they were grown"],
  ["Daniel", 2, 41, "Arid whereas thou", "And whereas thou"],
  ["Daniel", 6, 24, "brought that bad accused Daniel", "brought that had accused Daniel"],
  ["Luke", 3, 16, "one mightier that I, the", "one mightier than I, the"],
  ["Luke", 7, 28, "greater prophet that John the", "greater prophet than John the"],
  ["Isaiah", 40, 6, "of the held", "of the field"],
  ["Isaiah", 40, 7, "and the dower is fallen", "and the flower is fallen"],
  ["Psalm", 57, 12, "above the l heavens: and", "above the heavens: and"],
  ["Deuteronomy", 18, 18, "m I will", "I will"],
  ["2 Chronicles", 36, 22, "first year d of Cyrus", "first year of Cyrus"],
  ["Judges", 6, 13, "into the bands of Madian", "into the hands of Madian"],
  ["Psalm", 29, 10, "maketh the hood to dwell", "maketh the flood to dwell"],
  ["Psalm", 118, 1, "Give praise to Lord", "Give praise to the Lord"],
  ["Psalm", 138, 1, "praise thee, O lord,", "praise thee, O Lord,"],
  ["Psalm", 126, 1, "When the lord brought", "When the Lord brought"],
  ["Genesis", 11, 3, "bake them of stones, and slime instead of mortar.", "bake them with fire. And they had brick instead of stones, and slime instead of mortar."],
  ["Genesis", 11, 7, "and there may not understand", "and there confound their tongue, that they may not understand"],
  ["Hebrews", 11, 9, "he abode in the land, dwelling", "he abode in the land of promise, as in a strange country, dwelling"],
  ["Hebrews", 11, 15, "For they that say these things, do signify that they seek a country. 15 And truly", "And truly"],
  ["John", 4, 17, "Jesus saith to her: Go, call thy husband, and come hither. 17 The woman", "The woman"],
  ["Ephesians", 1, 18, "what the hope is of the glory", "what the hope is of his calling, and what are the riches of the glory"],
  ["1 Thessalonians", 2, 7, "Nor sought we glory of men, neither of you, nor of others. 7 Whereas", "Whereas"],
  ["Hosea", 11, 1, "so hath the king of Israel Israel was a child", "so hath the king of Israel passed away. Because Israel was a child"],
];

/**
 * Apply CORRECTIONS to a `{ book: { chapter: { verse: text } } }` bible in place.
 * Returns `{ applied, skipped, problems }` — `skipped` counts entries already
 * corrected upstream, `problems` describes entries that matched nothing.
 */
export function applyCorrections(bible) {
  let applied = 0;
  let skipped = 0;
  const problems = [];

  for (const [book, chapter, verse, wrong, right] of CORRECTIONS) {
    const ref = `${book} ${chapter}:${verse}`;
    const text = bible[book]?.[String(chapter)]?.[String(verse)];
    if (typeof text !== "string") {
      problems.push(`${ref} — verse not found`);
      continue;
    }
    // An entry that adds to the verse still matches `wrong` once applied; skip it.
    if (right.includes(wrong) && text.includes(right)) {
      skipped++;
      continue;
    }
    const hits = text.split(wrong).length - 1;
    if (hits === 0) {
      if (text.includes(right)) skipped++;
      else problems.push(`${ref} — no match for ${JSON.stringify(wrong)}`);
      continue;
    }
    if (hits > 1) {
      problems.push(`${ref} — ${JSON.stringify(wrong)} matches ${hits}× (must be unique)`);
      continue;
    }
    bible[book][String(chapter)][String(verse)] = text.replace(wrong, right);
    applied++;
  }

  return { applied, skipped, problems };
}

// Run directly: patch the committed src/data/dra.json in place.
if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync, writeFileSync } = await import("node:fs");
  const path = new URL("../src/data/dra.json", import.meta.url);
  const bible = JSON.parse(readFileSync(path, "utf8"));
  const { applied, skipped, problems } = applyCorrections(bible);
  if (applied) writeFileSync(path, JSON.stringify(bible));
  console.log(`dra-corrections: ${applied} applied, ${skipped} already correct`);
  for (const p of problems) console.warn(`  ! ${p}`);
  if (problems.length) process.exitCode = 1;
}
