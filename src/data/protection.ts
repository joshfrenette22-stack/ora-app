/** Prayers for protection: common prayers of the Church, gathered to be said together.
 *  Every text here is a traditional prayer in its customary English form. */

export type ProtBlock =
  | { type: "rule" }
  | { type: "heading"; text: string }
  | { type: "versicle"; a: string; text: string }
  | { type: "petition"; text: string; r: string }
  | { type: "lead"; text: string }
  | { type: "body"; text: string };

// Litany of the Most Precious Blood: the "save us" invocations.
const BLOOD_OF_CHRIST: string[] = [
  "Blood of Christ, only-begotten Son of the Eternal Father,",
  "Blood of Christ, Incarnate Word of God,",
  "Blood of Christ, of the New and Eternal Testament,",
  "Blood of Christ, falling upon the earth in the Agony,",
  "Blood of Christ, shed profusely in the Scourging,",
  "Blood of Christ, flowing forth in the Crowning with Thorns,",
  "Blood of Christ, poured out on the Cross,",
  "Blood of Christ, price of our salvation,",
  "Blood of Christ, without which there is no forgiveness,",
  "Blood of Christ, Eucharistic drink and refreshment of souls,",
  "Blood of Christ, stream of mercy,",
  "Blood of Christ, victor over demons,",
  "Blood of Christ, courage of Martyrs,",
  "Blood of Christ, strength of Confessors,",
  "Blood of Christ, bringing forth Virgins,",
  "Blood of Christ, help of those in peril,",
  "Blood of Christ, relief of the burdened,",
  "Blood of Christ, solace in sorrow,",
  "Blood of Christ, hope of the penitent,",
  "Blood of Christ, consolation of the dying,",
  "Blood of Christ, peace and tenderness of hearts,",
  "Blood of Christ, pledge of eternal life,",
  "Blood of Christ, freeing souls from purgatory,",
  "Blood of Christ, most worthy of all glory and honour,",
];

// Litany of Humility: the two groups of petitions.
const HUMILITY_DELIVER: string[] = [
  "From the desire of being esteemed,",
  "From the desire of being loved,",
  "From the desire of being extolled,",
  "From the desire of being honored,",
  "From the desire of being praised,",
  "From the desire of being preferred to others,",
  "From the desire of being consulted,",
  "From the desire of being approved,",
  "From the fear of being humiliated,",
  "From the fear of being despised,",
  "From the fear of suffering rebukes,",
  "From the fear of being calumniated,",
  "From the fear of being forgotten,",
  "From the fear of being ridiculed,",
  "From the fear of being wronged,",
  "From the fear of being suspected,",
];
const HUMILITY_DESIRE: string[] = [
  "That others may be loved more than I,",
  "That others may be esteemed more than I,",
  "That in the opinion of the world, others may increase and I may decrease,",
  "That others may be chosen and I set aside,",
  "That others may be praised and I unnoticed,",
  "That others may be preferred to me in everything,",
  "That others may become holier than I, provided that I become as holy as I should,",
];

export const PROTECTION: ProtBlock[] = [
  { type: "versicle", a: "℣.", text: "Our help is in the name of the Lord." },
  { type: "versicle", a: "℟.", text: "Who made heaven and earth." },
  { type: "rule" },
  { type: "heading", text: "Prayer to Saint Michael" },
  { type: "lead", text: "Saint Michael, the Archangel, defend us in battle. Be our protection against the wickedness and snares of the devil. May God rebuke him, we humbly pray; and do thou, O Prince of the heavenly host, by the power of God cast into hell Satan and all the evil spirits who prowl throughout the world seeking the ruin of souls. Amen." },
  { type: "heading", text: "To the Guardian Angel" },
  { type: "body", text: "Angel of God, my Guardian dear, to whom God's love commits me here, ever this day be at my side, to light and guard, to rule and guide. Amen." },
  { type: "rule" },
  { type: "body", text: "Our Father, who art in heaven, hallowed be thy name; thy kingdom come; thy will be done on earth as it is in heaven. Give us this day our daily bread; and forgive us our trespasses as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen." },
  { type: "body", text: "Hail Mary, full of grace. The Lord is with thee. Blessed art thou amongst women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen." },
  { type: "body", text: "Glory be to the Father, and to the Son, and to the Holy Spirit, as it was in the beginning, is now, and ever shall be, world without end. Amen." },
  { type: "rule" },
  { type: "heading", text: "Litany of the Most Precious Blood" },
  { type: "petition", text: "Lord have mercy.", r: "Lord have mercy." },
  { type: "petition", text: "Christ have mercy.", r: "Christ have mercy." },
  { type: "petition", text: "Lord have mercy.", r: "Lord have mercy." },
  { type: "petition", text: "Christ hear us.", r: "Christ graciously hear us." },
  { type: "petition", text: "God the Father of Heaven,", r: "have mercy on us." },
  { type: "petition", text: "God the Son, Redeemer of the World,", r: "have mercy on us." },
  { type: "petition", text: "God the Holy Spirit,", r: "have mercy on us." },
  { type: "petition", text: "Holy Trinity, One God,", r: "have mercy on us." },
  ...BLOOD_OF_CHRIST.map((text): ProtBlock => ({ type: "petition", text, r: "save us." })),
  { type: "petition", text: "Lamb of God, who takest away the sins of the world,", r: "spare us, O Lord." },
  { type: "petition", text: "Lamb of God, who takest away the sins of the world,", r: "graciously hear us, O Lord." },
  { type: "petition", text: "Lamb of God, who takest away the sins of the world,", r: "have mercy on us." },
  { type: "versicle", a: "℣.", text: "Thou hast redeemed us with thy Blood, O Lord." },
  { type: "versicle", a: "℟.", text: "And made of us a kingdom for our God." },
  { type: "body", text: "Let us pray. Almighty, and everlasting God, who hast appointed thine only-begotten Son to be the Redeemer of the world, and hast been pleased to be reconciled unto us by his Blood, grant us, we beseech thee, so to venerate with solemn worship the price of our salvation, that the power thereof may here on earth keep us from all things hurtful, and the fruit of the same may gladden us for ever hereafter in heaven. Through the same Christ our Lord. Amen." },
  { type: "rule" },
  { type: "heading", text: "Litany of Humility" },
  { type: "lead", text: "O Jesus, meek and humble of heart, hear me." },
  ...HUMILITY_DELIVER.map((text): ProtBlock => ({ type: "petition", text, r: "deliver me, Jesus." })),
  ...HUMILITY_DESIRE.map((text): ProtBlock => ({ type: "petition", text, r: "Jesus, grant me the grace to desire it." })),
  { type: "rule" },
  { type: "heading", text: "August Queen of the Heavens" },
  { type: "lead", text: "August Queen of the Heavens, heavenly Sovereign of the Angels, thou who from the beginning hast received from God the power and the mission to crush the head of Satan, we humbly beseech thee to send thy holy legions, so that under thy command and through thy power, they may pursue the demons and combat them everywhere, suppress their boldness, and drive them back into the abyss. O good and tender Mother, thou wilt always be our love and hope! O Divine Mother, send thy Holy Angels to defend us and to drive far away from us the cruel enemy. Holy Angels and Archangels, defend us, guard us. Amen." },
  { type: "petition", text: "Most Sacred Heart of Jesus,", r: "have mercy on us." },
  { type: "petition", text: "Mary, Help of Christians,", r: "pray for us." },
  { type: "petition", text: "Virgin Most Powerful,", r: "pray for us." },
  { type: "petition", text: "Saint Joseph,", r: "pray for us." },
  { type: "petition", text: "Saint Michael the Archangel,", r: "pray for us." },
  { type: "petition", text: "All You Holy Angels,", r: "pray for us." },
  { type: "body", text: "In the name of the Father, the Son and the Holy Spirit. Amen." },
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
