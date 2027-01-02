export const READINGS = {
  first: {
    label: "First Reading",
    cite: "1 Kings 17 · 1–6",
    title: "Elijah by the Brook",
    body: "And Elijah the Thesbite, of the inhabitants of Galaad, said to Achab: As the Lord liveth, before whom I stand, there shall not be dew nor rain these years, but according to the words of my mouth. And the word of the Lord came to him, saying: Get thee hence, and go toward the east, and hide thyself by the torrent of Carith, which is over against the Jordan. And there thou shalt drink of the torrent: and I have commanded the ravens to feed thee there.",
  },
  psalm: {
    label: "Responsorial Psalm",
    cite: "Psalm 4 · 2–8",
    title: "In Peace I Will Lie Down",
    refrain: "Let the light of thy countenance, O Lord, be signed upon us.",
    body: "When I called upon him, the God of my justice heard me: when I was in distress, thou hast enlarged me. Have mercy on me, and hear my prayer. The Lord hath heard me when I cried unto him. In peace in the selfsame I will sleep, and I will rest: for thou, O Lord, singularly hast settled me in hope.",
  },
  gospel: {
    label: "Gospel",
    cite: "Matthew 5 · 1–12",
    title: "The Beatitudes",
    body: "And seeing the multitudes, he went up into a mountain, and when he was set down, his disciples came unto him. And opening his mouth, he taught them, saying: Blessed are the poor in spirit: for theirs is the kingdom of heaven. Blessed are the meek: for they shall possess the land. Blessed are they that mourn: for they shall be comforted. Blessed are they that hunger and thirst after justice: for they shall have their fill.",
  },
} as const;

export const MYSTERY_SETS = {
  Joyful: [
    ["The Annunciation", "The angel Gabriel greets Mary; she says yes to God. — Fruit: Humility"],
    ["The Visitation", "Mary visits Elizabeth, who calls her blessed. — Fruit: Love of neighbor"],
    ["The Nativity", "Christ is born in Bethlehem. — Fruit: Poverty of spirit"],
    ["The Presentation", "The child is offered in the Temple. — Fruit: Obedience"],
    ["Finding in the Temple", "Found among the teachers. — Fruit: Joy in seeking God"],
  ],
  Sorrowful: [
    ["The Agony in the Garden", "He prays in anguish: thy will be done. — Fruit: Sorrow for sin"],
    ["The Scourging at the Pillar", "He bears the lash for us. — Fruit: Purity"],
    ["The Crowning with Thorns", "Mocked as a king. — Fruit: Courage"],
    ["The Carrying of the Cross", "He bears the wood to Calvary. — Fruit: Patience"],
    ["The Crucifixion", "He dies for our salvation. — Fruit: Perseverance"],
  ],
  Glorious: [
    ["The Resurrection", "Christ rises from the dead. — Fruit: Faith"],
    ["The Ascension", "He ascends to the Father. — Fruit: Hope"],
    ["Descent of the Holy Spirit", "The Spirit descends at Pentecost. — Fruit: Love"],
    ["The Assumption", "Mary is taken up body and soul. — Fruit: Devotion to Mary"],
    ["Coronation of Mary", "She is crowned Queen of Heaven. — Fruit: Eternal happiness"],
  ],
  Luminous: [
    ["The Baptism of the Lord", "The Father proclaims his beloved Son. — Fruit: Openness to the Spirit"],
    ["The Wedding at Cana", "Water becomes wine at Mary's word. — Fruit: To Jesus through Mary"],
    ["Proclamation of the Kingdom", "Repent and believe the Gospel. — Fruit: Conversion"],
    ["The Transfiguration", "His glory shines on the mountain. — Fruit: Desire for holiness"],
    ["Institution of the Eucharist", "He gives his Body and Blood. — Fruit: Adoration"],
  ],
} as const;

export const ROSARY_PRAYERS = {
  signCross: "In the name of the Father, and of the Son, and of the Holy Spirit. Amen.",
  // The Creed as printed in A Manual of Prayers for the Use of the Catholic Laity (1888), pp. 34-35.
  creed: "I believe in God, the Father Almighty, Creator of heaven and earth; and in Jesus Christ, his only Son, our Lord: who was conceived by the Holy Ghost, born of the Virgin Mary, suffered under Pontius Pilate, was crucified; died, and was buried. He descended into hell; the third day he arose again from the dead; he ascended into heaven, sitteth at the right hand of God the Father Almighty; from thence he shall come to judge the living and the dead. I believe in the Holy Ghost, the Holy Catholic Church, the communion of Saints, the forgiveness of sins, the resurrection of the body, and the life everlasting. Amen.",
  our: "Our Father, who art in heaven, hallowed be thy name; thy kingdom come, thy will be done, on earth as it is in heaven. Give us this day our daily bread, and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.",
  hail: "Hail Mary, full of grace, the Lord is with thee; blessed art thou amongst women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.",
  glory: "Glory be to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and ever shall be, world without end. Amen.",
  // Translated for this app from the Portuguese: "Ó meu Jesus, perdoai-nos, livrai-nos do fogo do
  // inferno, levai as alminhas todas para o Céu, principalmente aquelas que mais precisarem."
  fatima: "O my Jesus, forgive us, deliver us from the fire of hell; take all souls to heaven, and chiefly those who are most in need.",
  queen: "Hail, holy Queen, Mother of mercy, our life, our sweetness, and our hope. To thee do we cry, poor banished children of Eve; to thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us; and after this our exile, show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary. Pray for us, O holy Mother of God, that we may be made worthy of the promises of Christ. Amen.",
  offering: "O most holy Virgin Mary, we offer thee this Rosary. Present it, we pray, to thy divine Son for the needs of holy Mother Church, and for the intentions and well-being of our Holy Father, Pope Leo XIV.",
  intentions: "Let us pause, and call to mind the intentions for which we offer this Rosary.",
  // Collect of the Feast of the Holy Rosary, as printed in the Handbook of the Apostleship of Prayer (1898): https://archive.org/details/handbookofapostl00unse
  closing: "O God, whose only begotten Son, by his life, death and resurrection, hath purchased for us the rewards of eternal salvation: grant, we beseech thee, that, by meditating upon these mysteries in the most holy rosary of the Blessed Virgin Mary, we may both imitate what they contain, and obtain what they promise. Through the same Christ, our Lord. Amen.",
  // St. Michael, as printed in My Prayer-Book, F. X. Lasance (New York: Benziger, 1908): https://archive.org/details/MyPrayerBookHappinessInGoodness
  michael: "Holy Michael Archangel, defend us in the day of battle; be our safeguard against the wickedness and snares of the devil. May God rebuke him, we humbly pray; and do thou, prince of the heavenly host, by the power of God, thrust down to hell Satan and all wicked spirits, who roam through the world seeking the ruin of souls. Amen.",
} as const;

export const HOURS = [
  { name: "Office of Readings", en: "Matins · Vigils", time: "Any hour", lucide: "book-open" as const },
  { name: "Lauds", en: "Morning Prayer", time: "6 AM", lucide: "sunrise" as const },
  { name: "Terce", en: "Mid-Morning", time: "9 AM", lucide: "sun" as const },
  { name: "Sext", en: "Midday Prayer", time: "Noon", lucide: "sun" as const },
  { name: "None", en: "Mid-Afternoon", time: "3 PM", lucide: "sun" as const },
  { name: "Vespers", en: "Evening Prayer", time: "6 PM", lucide: "sunset" as const },
  { name: "Compline", en: "Night Prayer", time: "9 PM", lucide: "moon" as const },
] as const;

export const WEEKDAY_SET = ["Glorious", "Joyful", "Sorrowful", "Glorious", "Luminous", "Sorrowful", "Joyful"] as const;

/** The hour of the Divine Office closest to the given time of day. */
export function currentHourName(date: Date = new Date()): typeof HOURS[number]["name"] {
  const h = date.getHours();
  if (h >= 5 && h < 8) return "Lauds";
  if (h >= 8 && h < 11) return "Terce";
  if (h >= 11 && h < 14) return "Sext";
  if (h >= 14 && h < 17) return "None";
  if (h >= 17 && h < 21) return "Vespers";
  return "Compline";
}

export const ROSARY_INTENTIONS = [
  "The Holy Souls",
  "My Family",
  "Peace in the World",
  "In Thanksgiving",
  "The Sick & Suffering",
  "A Personal Intention",
] as const;

const V = "\u2123.", R = "\u211F.";
const versicle = (a: string, text: string) => ({ type: "versicle" as const, a, text });

export const DEVOTIONS = {
  // Morning, noon and evening; a Hail Mary follows each of the three verses. The verses
  // and the prayer are as printed in A Manual of Prayers for the Use of the Catholic
  // Laity (1888), pp. 55-56: https://archive.org/details/manualofprayersf00cath
  angelus: {
    title: "The Angelus",
    sub: "Morning, noon and evening",
    blocks: [
      versicle(V, "The Angel of the Lord declared unto Mary."),
      versicle(R, "And she conceived by the Holy Ghost."),
      { type: "body" as const, text: ROSARY_PRAYERS.hail },
      { type: "rule" as const },
      versicle(V, "Behold the handmaid of the Lord."),
      versicle(R, "Be it done unto me according to thy word."),
      { type: "body" as const, text: ROSARY_PRAYERS.hail },
      { type: "rule" as const },
      versicle(V, "And the Word was made Flesh."),
      versicle(R, "And dwelt among us."),
      { type: "body" as const, text: ROSARY_PRAYERS.hail },
      { type: "rule" as const },
      versicle(V, "Pray for us, O holy Mother of God,"),
      versicle(R, "That we may be made worthy of the promises of Christ."),
      { type: "body" as const, text: "Pour forth, we beseech thee, O Lord, thy grace into our hearts; that as we have known the Incarnation of Christ thy Son by the message of an Angel, so, by his Passion and Cross, we may be brought to the glory of his resurrection; through the same Christ our Lord. Amen." },
    ],
  },
  // Takes the place of the Angelus from Easter Sunday to Pentecost (churchYear.ts).
  // Wording: A Manual of Prayers (1888), pp. 78-79.
  regina: {
    title: "Regina Caeli",
    sub: "In place of the Angelus until Pentecost",
    blocks: [
      versicle(V, "O Queen of heaven, rejoice! Alleluia."),
      versicle(R, "For he whom thou didst merit to bear, Alleluia,"),
      versicle(V, "Hath arisen, as he said, Alleluia."),
      versicle(R, "Pray for us to God. Alleluia."),
      { type: "rule" as const },
      versicle(V, "Rejoice and be glad, O Virgin Mary. Alleluia."),
      versicle(R, "For the Lord hath risen indeed. Alleluia."),
      { type: "body" as const, text: "O God, who, through the Resurrection of thy Son our Lord Jesus Christ, didst vouchsafe to fill the world with joy; grant, we beseech thee, that, through his Virgin Mother, Mary, we may lay hold on the joys of everlasting life. Through the same Christ our Lord. Amen." },
    ],
  },
  michael: {
    title: "St. Michael",
    sub: "Prayer for protection",
    blocks: [
      { type: "lead" as const, text: "Holy Michael Archangel, defend us in the day of battle; be our safeguard against the wickedness and snares of the devil." },
      { type: "body" as const, text: "May God rebuke him, we humbly pray; and do thou, prince of the heavenly host, by the power of God, thrust down to hell Satan and all wicked spirits, who roam through the world seeking the ruin of souls. Amen." },
    ],
  },
  // Wording: A Manual of Prayers (1888), pp. 381-382.
  memorare: {
    title: "The Memorare",
    sub: "To Our Lady",
    blocks: [
      { type: "lead" as const, text: "Remember, O most loving Virgin Mary, that never was it known that any one who fled to thy protection, implored thy help, and sought thine intercession, was left forsaken." },
      { type: "body" as const, text: "Inspired with this confidence, I fly unto thee, O Virgin of virgins, my Mother. To thee I come; before thee I stand, sinful and sorrowful. O Mother of the Word, despise not my words, but graciously hear and grant my prayer. Amen." },
    ],
  },
  // Requiem aeternam: said for the dead, and by custom when passing a graveyard.
  eternal: {
    title: "Eternal Rest",
    sub: "For the faithful departed",
    blocks: [
      { type: "lead" as const, text: "Eternal rest grant unto them, O Lord, and let perpetual light shine upon them." },
      { type: "body" as const, text: "May their souls and the souls of all the faithful departed, through the mercy of God, rest in peace. Amen." },
    ],
  },
} as const;
