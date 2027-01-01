/** Prayers for protection: common prayers of the Church, chosen and ordered for this app.
 *
 *  Where each text comes from:
 *  - Psalm 90 (Qui habitat): Douay-Rheims, 1899 American Edition (Psalm 91 in dra.json's numbering).
 *  - We fly to thy patronage: A Manual of Prayers for the Use of the Catholic Laity (1888), p. 56.
 *    https://archive.org/details/manualofprayersf00cath
 *  - Litany of Humility: Little Manual of Novices (New York: Sadlier, 1880), pp. 132-134, word for word.
 *    https://archive.org/details/littlemanualofno00sylv
 *  - St. Michael: My Prayer-Book, F. X. Lasance (1908).
 *    https://archive.org/details/MyPrayerBookHappinessInGoodness
 *  - The Guardian Angel, Our Father, Hail Mary, Glory Be: as in the same old prayer books. */

export type ProtBlock =
  | { type: "rule" }
  | { type: "heading"; text: string }
  | { type: "versicle"; a: string; text: string }
  | { type: "petition"; text: string; r: string }
  | { type: "lead"; text: string }
  | { type: "body"; text: string };

// Litany of Humility (1880): the three groups of petitions.
const HUMILITY_DELIVER: string[] = [
  "From the desire of being esteemed,",
  "From the desire of being loved,",
  "From the desire of being sought,",
  "From the desire of being honored,",
  "From the desire of being praised,",
  "From the desire of being preferred,",
  "From the desire of being consulted,",
  "From the desire of being approved,",
  "From the desire of being considered,",
  "From the fear of being humbled,",
  "From the fear of being despised,",
  "From the fear of being rebuffed,",
  "From the fear of being calumniated,",
  "From the fear of being forgotten,",
  "From the fear of being ridiculed,",
  "From the fear of being wronged,",
  "From the fear of being suspected,",
];
const HUMILITY_WISH: string[] = [
  "That others may be loved more than I,",
  "That others may be esteemed more than I,",
  "That others may grow in the opinion of the world and I diminish,",
  "That others may be employed and I set aside,",
  "That others may be praised and I forgotten,",
  "That others may be preferred before me in everything,",
  "That others may be more holy than I, provided I am as holy as I can be,",
];

// Psalm 90, "He that dwelleth in the aid of the most High", verse by verse.
const PSALM_90: string[] = [
  "The praise of a canticle for David. He that dwelleth in the aid of the most High, shall abide under the protection of the God of Jacob.",
  "He shall say to the Lord: Thou art my protector, and my refuge: my God, in him will I trust.",
  "For he hath delivered me from the snare of the hunters: and from the sharp word.",
  "He will overshadow thee with his shoulders: and under his wings thou shalt trust.",
  "His truth shall compass thee with a shield: thou shalt not be afraid of the terror of the night.",
  "Of the arrow that flieth in the day, of the business that walketh about in the dark: of invasion, or of the noonday devil.",
  "A thousand shall fall at thy side, and ten thousand at thy right hand: but it shall not come nigh thee.",
  "But thou shalt consider with thy eyes: and shalt see the reward of the wicked.",
  "Because thou, O Lord, art my hope: thou hast made the most High thy refuge.",
  "There shall no evil come to thee: nor shall the scourge come near thy dwelling.",
  "For he hath given his angels charge over thee; to keep thee in all thy ways.",
  "In their hands they shall bear thee up: lest thou dash thy foot against a stone.",
  "Thou shalt walk upon the asp and the basilisk: and thou shalt trample under foot the lion and the dragon.",
  "Because he hoped in me I will deliver him: I will protect him because he hath known my name.",
  "He shall cry to me, and I will hear him: I am with him in tribulation, I will deliver him, and I will glorify him.",
  "I will fill him with length of days; and I will shew him my salvation.",
];

export const PROTECTION: ProtBlock[] = [
  { type: "heading", text: "Prayer to Saint Michael" },
  { type: "lead", text: "Holy Michael Archangel, defend us in the day of battle; be our safeguard against the wickedness and snares of the devil. May God rebuke him, we humbly pray; and do thou, prince of the heavenly host, by the power of God, thrust down to hell Satan and all wicked spirits, who roam through the world seeking the ruin of souls. Amen." },
  { type: "heading", text: "To the Guardian Angel" },
  { type: "body", text: "Angel of God, my Guardian dear, to whom God's love commits me here, ever this day be at my side, to light and guard, to rule and guide. Amen." },
  { type: "rule" },
  { type: "heading", text: "Psalm 90" },
  ...PSALM_90.map((text): ProtBlock => ({ type: "body", text })),
  { type: "body", text: "Glory be to the Father, and to the Son, and to the Holy Spirit, as it was in the beginning, is now, and ever shall be, world without end. Amen." },
  { type: "rule" },
  { type: "heading", text: "We Fly to Thy Patronage" },
  { type: "lead", text: "We fly to thy patronage, O holy Mother of God. Despise not our petitions in our necessities: but deliver us from all dangers, O ever glorious and blessed Virgin." },
  { type: "rule" },
  { type: "heading", text: "Litany of Humility" },
  { type: "lead", text: "O Jesus meek and humble of heart! Jesus, hear me." },
  ...HUMILITY_DELIVER.map((text): ProtBlock => ({ type: "petition", text, r: "Deliver me, Jesus." })),
  ...HUMILITY_WISH.map((text): ProtBlock => ({ type: "petition", text, r: "Jesus, grant me the grace to wish." })),
  { type: "rule" },
  { type: "body", text: "Our Father, who art in heaven, hallowed be thy name; thy kingdom come; thy will be done on earth as it is in heaven. Give us this day our daily bread; and forgive us our trespasses as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen." },
  { type: "body", text: "Hail Mary, full of grace. The Lord is with thee. Blessed art thou amongst women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen." },
  { type: "body", text: "In the name of the Father, and of the Son, and of the Holy Spirit. Amen." },
];

/** The spoken form of a block, or null for a rule or a heading. */
export function protBlockSpeech(b: ProtBlock): string | null {
  if (b.type === "rule" || b.type === "heading") return null;
  if (b.type === "petition") return `${b.text} ${b.r}`;
  return b.text;
}

/** All of it as one text, for the playlist. */
export function protectionText(): string {
  return PROTECTION.map(protBlockSpeech).filter((t): t is string => t !== null).join(" ");
}
