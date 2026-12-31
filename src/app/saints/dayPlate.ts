import type { PlateKey } from "@/lib/plates";

/* Which engraving belongs to a day (design/boards/Plates.html and Plates2.html).
   A feast with its own plate is found by its name; a saint without one takes the
   plate that stands in for saints of that kind. */

const FEASTS: [RegExp, PlateKey][] = [
  [/Epiphany/, "epiphany"],
  [/Holy Family/, "holyfamily"],
  [/Palm Sunday/, "palms"],
  [/Holy Thursday/, "supper"],
  [/Good Friday/, "sorrowful"],
  [/Easter Vigil|Holy Saturday/, "paschal"],
  [/Ascension/, "ascension"],
  [/Pentecost/, "pentecost"],
  [/Trinity/, "trinity"],
  [/Body and Blood|Corpus Christi/, "monstrance"],
  [/Sacred Heart/, "sacredheart"],
  [/Assumption/, "assumption"],
  [/All Saints/, "allsaints"],
  [/All Souls|Faithful Departed/, "allsouls"],
  [/King of the Universe|Christ the King/, "king"],
  [/Transfiguration/, "transfig"],
  [/Immaculate Conception/, "immaculate"],
  [/Mother of God/, "motherofgod"],
  [/Presentation of the Lord/, "presentation"],
  [/Annunciation/, "angelus"],
  [/Baptism of the Lord/, "luminous"],
  [/Guadalupe/, "guadalupe"],
  [/Queenship/, "queen"],
  [/Help of Christians/, "helpchristians"],
  [/Peter and Paul/, "peterpaul"],
  [/(Nativity|Birth) of (Saint )?John the Baptist/, "johnbaptist"],
  [/Alphonsus/, "alphonsus"],
  [/Saint Joseph/, "joseph"],
  [/Michael/, "michael"],
];

/** The plate of a feast that has its own, or of a Sunday of Advent; otherwise null. */
export function feastPlate(name: string, season: string, sunday: boolean): PlateKey | null {
  const own = FEASTS.find(([pattern]) => pattern.test(name));
  if (own) return own[1];
  return sunday && season === "Advent" ? "wreath" : null;
}

/** The plate that stands in for a saint of this kind ("Bishop and Martyr", "Virgin"…). */
export function commonPlate(role: string): PlateKey | null {
  if (/apostle|evangelist/i.test(role)) return "apostle";
  if (/martyr/i.test(role)) return "martyr";
  if (/doctor/i.test(role)) return "doctor";
  if (/bishop|pope/i.test(role)) return "bishop";
  if (/virgin/i.test(role)) return "holywoman";
  if (/priest|religious|abbot|deacon/i.test(role)) return "monk";
  return null;
}
