'use strict';
/* =========================================================
   LOOKMAXXING – alles lokal auf dem Handy, kein Server.
   Daten: localStorage (Fortschritt) + IndexedDB (Fotos)
   ========================================================= */

/* ---------- Helfer ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const keyOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const today = () => keyOf();
const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WDS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const fmtDate = k => { const d = dateOf(k); return `${WD[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`; };
const shortDate = k => { const d = dateOf(k); return `${d.getDate()}.${d.getMonth() + 1}.${String(d.getFullYear()).slice(2)}`; };
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pct = (a, b) => b ? clamp(Math.round(a / b * 100), 0, 100) : 0;
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };

/* ---------- Speicher ---------- */
const STORE = 'lm_v1';
const DEF = () => ({ v: 1, profile: null, settings: { waterGoal: 3000, sleepGoal: 8 }, days: {}, skills: {}, weights: [], lastRank: 0, hideInstall: false });
let S = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && s.v) { const d = DEF(); return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } }; }
  } catch (e) { }
  return DEF();
})();
const save = () => localStorage.setItem(STORE, JSON.stringify(S));
// Programmstart = Basis für Trainingsblöcke (Deload) und Skincare-Einstiegsphase
const ensureStart = () => { if (!S.start) { S.start = Object.keys(S.days).sort()[0] || keyOf(); save(); } };
ensureStart();
const EMPTY_DAY = () => ({ tasks: {}, water: 0, sleep: null, foods: [], posture: [false, false, false], skin: { am: [], pm: [] }, wo: {} });
const fill = d => { const e = EMPTY_DAY(); for (const p in e) if (d[p] === undefined) d[p] = e[p]; return d; };
const dayRO = k => S.days[k] ? fill(S.days[k]) : EMPTY_DAY();
const dayW = (k = today()) => { if (!S.days[k]) S.days[k] = EMPTY_DAY(); return fill(S.days[k]); };

/* =========================================================
   TRAINING – Calisthenics + Kurzhanteln, 7 Tage
   Wissenschaft: 10–20 harte Sätze/Muskel/Woche, 2x Frequenz,
   1–3 Wdh vor Versagen, Double Progression.
   ========================================================= */
// t: kg = Kurzhantel, bw = Körpergewicht (+Weste), time = Sekunden, min = Minuten
const EX = {
  hs_wall: { n: 'Handstand an der Wand', t: 'time', r: [20, 60], s: 4, cue: 'Bauch zur Wand, Arme durchgestreckt, Körper eine Linie, Schultern aktiv zu den Ohren schieben.' },
  hspu: { n: 'HSPU-Progression', t: 'bw', r: [5, 10], s: 4, cue: 'Deine aktuelle Stufe aus dem Skill-Baum (Pike → erhöhter Pike → Wand-HSPU). 4×10 sauber = nächste Stufe.' },
  dips: { n: 'Dips', t: 'bw', r: [8, 15], s: 4, cue: 'Leicht nach vorne lehnen, runter bis Oberarm parallel. Mehr als 15 → Weste an.' },
  db_ohp: { n: 'KH Schulterdrücken', t: 'kg', r: [8, 12], s: 3, cue: 'Rumpf fest, nicht ins Hohlkreuz. Unten Ellbogen leicht vor dem Körper.' },
  db_lat: { n: 'KH Seitheben', t: 'kg', r: [12, 20], s: 4, cue: 'DIE V-Form-Übung. Leicht vorgebeugt, Ellbogen führen, oben kurz halten. Lieber leicht & sauber.' },
  pl_pushup: { n: 'Deep Push-ups (Parallettes)', t: 'bw', r: [10, 20], s: 3, cue: 'Tief unter Griffhöhe → volle Brustdehnung. Mehr als 20 → Weste an.' },
  db_tri: { n: 'KH Trizeps über Kopf', t: 'kg', r: [10, 15], s: 3, cue: 'Ellbogen eng, volle Dehnung hinter dem Kopf.' },
  pu_wide: { n: 'Klimmzüge weit', t: 'bw', r: [5, 10], s: 4, cue: 'Etwas breiter als schulterbreit, Brust zur Stange, Schulterblätter runter. Mehr als 10 → Weste.' },
  db_row: { n: 'KH Rudern einarmig', t: 'kg', r: [8, 12], s: 4, cue: 'Pro Seite. Ellbogen Richtung Hüfte ziehen, unten volle Dehnung. Baut Rückenbreite.' },
  chinup: { n: 'Chin-ups (Untergriff)', t: 'bw', r: [6, 12], s: 3, cue: 'Schulterbreit, volle Bewegung: ganz gestreckt bis Kinn über Stange.' },
  db_rdelt: { n: 'KH Reverse Flys', t: 'kg', r: [12, 20], s: 3, cue: 'Vorgebeugt, Arme seitlich nach hinten. Hintere Schulter = 3D-Schultern + bessere Haltung.' },
  db_curl: { n: 'KH Curls', t: 'kg', r: [8, 12], s: 3, cue: 'Ellbogen fix, 2–3 s langsam runter.' },
  hang_raise: { n: 'Hängendes Beinheben', t: 'bw', r: [8, 15], s: 3, cue: 'Ohne Schwung, Becken einrollen. Zu schwer → Knie anziehen.' },
  bss: { n: 'Bulgarian Split Squats', t: 'kg', r: [8, 12], s: 4, cue: 'Pro Seite. Hinterer Fuß erhöht. Bei 15 kg zu leicht: 3 s runter + 1 s Pause unten.' },
  db_rdl: { n: 'KH Rumänisches Kreuzheben', t: 'kg', r: [8, 12], s: 4, cue: 'Hüfte nach hinten, Rücken gerade, Dehnung in den Beinbeugern spüren.' },
  goblet: { n: 'Goblet Squat (Pause unten)', t: 'kg', r: [10, 15], s: 3, cue: '2 s Pause unten, Knie nach außen, Brust hoch.' },
  calf: { n: 'Wadenheben einbeinig', t: 'kg', r: [10, 20], s: 4, cue: 'Auf einer Stufe, ganz runter dehnen, oben 1 s halten.' },
  lsit: { n: 'L-Sit (Parallettes)', t: 'time', r: [10, 30], s: 4, cue: 'Deine Stufe aus dem Skill-Baum. Schultern runterdrücken, Beine aktiv.' },
  hollow: { n: 'Hollow Body Hold', t: 'time', r: [30, 60], s: 3, cue: 'Lendenwirbelsäule bleibt am Boden, Arme über Kopf.' },
  zone2: { n: 'Zone-2-Lauf / zügig gehen', t: 'min', r: [30, 45], s: 1, cue: 'Tempo, bei dem du noch reden kannst. Hält dich lean, während du Muskeln aufbaust.' },
  hs_free: { n: 'Freien Handstand üben', t: 'min', r: [10, 15], s: 1, cue: 'Kick-ups, Balance über die Finger. Qualität vor Quantität, frisch üben.' },
  mobility: { n: 'Mobility Schultern & Hüfte', t: 'min', r: [10, 15], s: 1, cue: 'Handgelenke für Handstand vorbereiten, Brust/Schultern dehnen, Hüftbeuger, BWS.' },
  pu_weighted: { n: 'Klimmzüge (mit Weste)', t: 'bw', r: [5, 8], s: 4, cue: 'Schwerer Tag: Weste an, sobald du 8 sauber schaffst.' },
  pseudo_pl: { n: 'Pseudo-Planche Push-ups', t: 'bw', r: [8, 12], s: 3, cue: 'Auf Parallettes, Schultern vor die Hände lehnen. Baut vordere Schulter + Planche.' },
  dips_max: { n: 'Dips (1 Wdh vor Versagen)', t: 'bw', r: [10, 25], s: 3, cue: 'Eine Wiederholung im Tank lassen.' },
  arms_ss: { n: 'Supersatz Curls + Trizeps', t: 'kg', r: [10, 15], s: 3, cue: 'Direkt hintereinander, 60 s Pause.' },
  expl_pu: { n: 'Explosive Klimmzüge (Muscle-Up)', t: 'bw', r: [3, 5], s: 5, cue: 'So hoch wie möglich ziehen, Bauch zur Stange. 2 Min Pause, jede Wdh max. explosiv.' },
  rev_lunge: { n: 'KH Ausfallschritte rückwärts', t: 'kg', r: [10, 12], s: 3, cue: 'Pro Seite, kontrolliert, Knie fast bis zum Boden.' },
  sl_rdl: { n: 'Einbeiniges KH-Kreuzheben', t: 'kg', r: [8, 12], s: 3, cue: 'Pro Seite. Balance + Beinbeuger + Po.' },
  shrimp: { n: 'Shrimp-/Pistol-Squat-Progression', t: 'bw', r: [5, 10], s: 3, cue: 'Pro Seite. Am Türrahmen festhalten zum Start, tief und kontrolliert.' },
  dragon: { n: 'Dragon-Flag-Progression', t: 'bw', r: [5, 10], s: 3, cue: 'Tuck-Variante starten, langsam ablassen.' },
  ruck: { n: 'Goggins-Ruck: Gehen/Laufen mit Weste', t: 'min', r: [45, 75], s: 1, cue: 'Weste an, lange Einheit. Wenn du aufhören willst: noch 10 Minuten (40-%-Regel).' },
  stretch: { n: 'Stretching + Wochenrückblick', t: 'min', r: [15, 20], s: 1, cue: 'Ganzkörper dehnen. Dann: Was lief gut? Was ziehst du nächste Woche härter durch?' },
  neck: { n: 'Nacken-Isometrie (4 Richtungen)', t: 'time', r: [20, 40], s: 3, cue: 'Hand gegen Stirn, Hinterkopf, linke und rechte Seite drücken. Der Kopf bleibt still. Zeit pro Richtung. Ein kräftiger Nacken lässt Gesicht und Silhouette maskuliner wirken.' },
};
// V-Form-Übungen (Lat + Schultern) bekommen ein V-Zeichen
['pu_wide', 'db_row', 'chinup', 'db_lat', 'db_ohp', 'hspu', 'pu_weighted', 'expl_pu', 'db_rdelt'].forEach(id => { EX[id].v = true; });
// Übungen, deren Variante vom Skill-Baum abhängt
EX.hspu.sk = 'hspu'; EX.hs_wall.sk = 'hs'; EX.hs_free.sk = 'hs'; EX.lsit.sk = 'lsit'; EX.expl_pu.sk = 'mu';
// Schlüssel = JS-Wochentag (0 = Sonntag)
const PLAN = {
  1: { name: 'Push · Schultern + Handstand', tag: 'PUSH', ex: ['hs_wall', 'hspu', 'dips', 'db_ohp', 'db_lat', 'pl_pushup', 'db_tri'] },
  2: { name: 'Pull · Rückenbreite', tag: 'PULL', ex: ['pu_wide', 'db_row', 'chinup', 'db_rdelt', 'db_curl', 'hang_raise'] },
  3: { name: 'Beine + Core + Nacken', tag: 'LEGS', ex: ['bss', 'db_rdl', 'goblet', 'calf', 'lsit', 'hollow', 'neck'] },
  4: { name: 'Goggins Engine · Cardio + Skill', tag: 'ENGINE', ex: ['zone2', 'hs_free', 'mobility'] },
  5: { name: 'Upper · V-Taper', tag: 'UPPER', ex: ['pu_weighted', 'hspu', 'pseudo_pl', 'db_row', 'db_lat', 'dips_max', 'arms_ss'] },
  6: { name: 'Beine B + Muscle-Up + Schultern', tag: 'SKILL', ex: ['expl_pu', 'rev_lunge', 'sl_rdl', 'shrimp', 'calf', 'db_lat*3', 'neck'] },
  0: { name: 'Goggins Long Day', tag: 'GRIND', ex: ['ruck', 'hs_free', 'stretch'] },
};
// "id*3" = Übung mit abweichender Satzzahl an diesem Tag
const planEx = wd => PLAN[wd].ex.map(s => { const [id, n] = s.split('*'); return { id, sets: n ? +n : EX[id].s }; });
const setsFor = (id, k) => (planEx(dateOf(k).getDay()).find(x => x.id === id) || { sets: EX[id].s }).sets;
const WARM = {
  push: 'Armkreisen, Handgelenke kreisen + dehnen (wichtig für Handstand!), 10 Scapula-Push-ups, 1 leichter Satz der ersten Übung',
  pull: '2× 20 s locker hängen, 10 Scapula-Pull-ups, Armkreisen, 1 leichter Satz der ersten Übung',
  legs: '2 Min Hampelmann, 10 Squats ohne Gewicht, 10 Ausfallschritte, Hüftkreisen',
  easy: '5 Min locker gehen, Handgelenke + Schultern kreisen',
};
const WARM_BY_DAY = { 1: 'push', 2: 'pull', 3: 'legs', 4: 'easy', 5: 'push', 6: 'pull', 0: 'easy' };
const SKILLS = [
  { id: 'hs', n: 'Handstand', steps: ['Wand-Handstand (Bauch zur Wand) 30 s', 'Wand-Handstand 60 s', 'Kick-up, frei 5 s halten', 'Frei 15 s', 'Frei 30 s', 'Frei 60 s'] },
  { id: 'hspu', n: 'Handstand Push-up', steps: ['Pike Push-ups 3×10', 'Erhöhte Pike Push-ups 3×10', 'Wand-HSPU Negativ 3×5 (5 s runter)', 'Wand-HSPU 3×5', 'Wand-HSPU auf Parallettes (Deficit) 3×5', 'Freistehender HSPU'] },
  { id: 'lsit', n: 'L-Sit', steps: ['Tuck L-Sit 20 s', 'Ein Bein gestreckt 20 s', 'L-Sit 10 s', 'L-Sit 30 s', 'V-Sit-Ansatz 5 s'] },
  { id: 'mu', n: 'Muscle-Up', steps: ['10 saubere Klimmzüge', '5 Klimmzüge Brust zur Stange', '5 explosive Klimmzüge (Bauch zur Stange)', '3 negative Muscle-ups', '1 Muscle-up mit Schwung', '1 Strict Muscle-up'] },
  { id: 'fl', n: 'Front Lever', steps: ['Tuck 15 s', 'Advanced Tuck 10 s', 'Ein Bein 10 s', 'Straddle 5 s', 'Full Front Lever 5 s'] },
  { id: 'pl', n: 'Planche', steps: ['Planche Lean 30 s', 'Frog Stand 30 s', 'Tuck Planche 10 s', 'Advanced Tuck 10 s', 'Straddle Planche 5 s'] },
];

/* ---------- Skincare (Mischhaut, deine Produkte) ---------- */
const AM = [
  { n: 'Cleanser', d: 'Lauwarm, 30–60 s einmassieren, abspülen.' },
  { n: 'Niacinamide 10% + Zinc 1%', d: '2–3 Tropfen aufs ganze Gesicht. Gegen Glanz in der T-Zone, große Poren, Rötungen.' },
  { n: 'Hyaluronic Acid 2% + B5', d: 'Auf noch leicht feuchte Haut, 2–3 Tropfen.' },
  { n: 'Caffeine Solution 5% + EGCG', d: '1 Tropfen, unter den Augen einklopfen – gegen Augenringe & Schwellungen.' },
  { n: 'Feuchtigkeitscreme', d: 'Erbsengroß, schließt alles ein.' },
  { n: 'Sonnencreme SPF 30–50', d: 'PFLICHT – wegen Glycolic & Salicylic ist deine Haut lichtempfindlicher. 2 Fingerlängen für Gesicht + Hals.' },
];
const ACTIVE = {
  bha: { short: 'BHA', n: 'Salicylic Acid 2% Solution', d: 'Vor allem T-Zone (Stirn, Nase, Kinn). Löst Mitesser & Pickel aus den Poren. 1–2 Min einziehen lassen.' },
  aha: { short: 'AHA', n: 'Glycolic Acid 7% Toner', d: 'Auf ein Wattepad, übers Gesicht wischen (Augen aussparen), nicht abspülen. Glättet die Haut & lässt Pickelmale verblassen. Kribbeln ok, Brennen = abwaschen.' },
  rest: { short: 'Pause', n: 'Erholungsabend – keine Säure', d: 'Haut regeneriert. Optional Niacinamide statt Säure.' },
};
const PM_ACT = { 1: 'bha', 2: 'rest', 3: 'aha', 4: 'bha', 5: 'rest', 6: 'aha', 0: 'rest' };
// Einstiegsphase (erste 2 Wochen): nur 1× BHA + 1× AHA pro Woche, damit sich die Haut gewöhnt
const PM_RAMP = { 1: 'bha', 4: 'aha' };
const skinRamp = k => !S.settings.skinFull && (dateOf(k) - dateOf(S.start)) / 864e5 < 14;
const actKey = k => skinRamp(k) ? (PM_RAMP[dateOf(k).getDay()] || 'rest') : PM_ACT[dateOf(k).getDay()];
const activeFor = k => ACTIVE[actKey(k)];
const pmSteps = k => [
  { n: 'Cleanser', d: 'Schweiß, Sonnencreme & Dreck vom Tag runter. Nach dem Training immer waschen.' },
  { ...activeFor(k), hl: true },
  { n: 'Hyaluronic Acid 2% + B5', d: 'Auf leicht feuchte Haut.' },
  { n: 'Caffeine Solution 5%', d: 'Unter die Augen.' },
  { n: 'Feuchtigkeitscreme', d: 'Etwas mehr als morgens, wenn die Haut spannt.' },
];

/* ---------- Goggins – tägliche "Hard Thing"-Challenge ---------- */
const GOGGINS = [
  'Kalt duschen – die letzten 2 Minuten eiskalt',
  'Accountability Mirror: 3 ehrliche Ziele auf Zettel an den Spiegel',
  'Erste 60 Minuten nach dem Aufstehen kein Handy',
  'Bei jeder Übung heute 1 Satz extra',
  '100 Burpees über den Tag verteilt',
  'Cookie Jar: 3 Dinge aufschreiben, die du schon geschafft hast',
  '30 Min laufen/gehen ohne Musik – nur du und deine Gedanken',
  'Heute null Zucker, null Fast Food',
  'Plank: insgesamt 5 Minuten heute',
  '30 Minuten früher aufstehen als sonst',
  'Max-Klimmzug-Test am Abend – Rekord brechen',
  'Die eine Sache erledigen, die du seit Tagen aufschiebst',
  '10.000 Schritte, egal was',
  'Wandsitz: 3 Minuten am Stück',
  '50 Liegestütze, bevor du dich heute zum Essen hinsetzt',
];

/* ---------- Guide & Tipps ---------- */
const GUIDE = [
  ['Körperfett – der größte Hebel', '<p>Bei etwa 10–14 % Körperfett werden Kieferlinie, Wangenknochen und Bauch sichtbar. Darum machst du einen <b>Lean Bulk</b>: langsam zunehmen, damit fast nur Muskeln dazukommen und du definiert bleibst.</p>'],
  ['V-Form wie ein Schwimmer', '<p>Die Breite kommt vom <b>Lat</b> (Klimmzüge, Rudern) und von der <b>seitlichen Schulter</b> (Seitheben, HSPU). Die schmale Taille kommt von wenig Körperfett. Wenn ein Schwimmbad in der Nähe ist, ist Schwimmen als Cardio perfekt für genau diesen Look.</p>'],
  ['Training nach Wissenschaft', '<ul class="info"><li>10–20 harte Sätze pro Muskel und Woche</li><li>Jeden Muskel 2× pro Woche</li><li>Sätze bis 1–3 Wdh vor dem Versagen</li><li><b>Progressive Overload:</b> erst mehr Wdh → dann mehr Gewicht/Weste → dann schwerere Variante</li><li>Muskeln wachsen in der Erholung. Deshalb sind Do & So harte, aber andere Tage (Cardio/Skill) statt 7× dieselben Muskeln.</li></ul>'],
  ['Ernährung für Lean Bulk', '<ul class="info"><li>Protein: ca. 2 g pro kg Körpergewicht</li><li>Kalorien: +200–300 über deinem Bedarf</li><li>Ziel auf der Waage: +0,1–0,3 kg pro Woche. Mehr = Fett, weniger = kaum Aufbau.</li><li>Viel Gemüse, Reis, Kartoffeln, Haferflocken, Eier, Quark, Hähnchen, Fisch.</li></ul>'],
  ['Schlaf', '<p>7,5–9 Stunden. Wenig Schlaf bedeutet ein aufgedunsenes Gesicht, Augenringe, weniger Testosteron und schlechteren Muskelaufbau. Geh immer zur gleichen Zeit ins Bett, leg das Handy 30 Min vorher weg und halte das Zimmer kühl und dunkel.</p>'],
  ['Wasser, Salz & Gesichts-Bloat', '<p>Trink 3 L Wasser am Tag. Iss abends nicht stark salzig oder hochverarbeitet und lass Alkohol weg. Dann ist das Gesicht morgens weniger aufgedunsen und die Kieferlinie sichtbarer.</p>'],
  ['Haltung', '<p>Ein nach vorne geschobener Kopf und runde Schultern lassen dich kleiner und schwächer wirken. Dagegen helfen Rücken- und hinteres Schultertraining, Brust dehnen und das Kinn leicht zurücknehmen. In Ruhe liegt die Zunge locker am Gaumen und die Lippen sind geschlossen. Das ist eine gute Gewohnheit, aber kein Wundermittel.</p>'],
  ['Haut', '<p>Regelmäßigkeit bringt mehr als viele Produkte. Benutz jeden Tag SPF und führ neue Produkte immer einzeln ein. Deine Routine steht im Tab <b>Skin</b>.</p>'],
  ['Grooming', '<ul class="info"><li>Haarschnitt alle 3–5 Wochen</li><li>Augenbrauen: nur Mitte & Ausreißer, nicht formen</li><li>Bart: sauber konturiert oder komplett glatt</li><li>Zähne: 2× putzen + Zahnseide, Lippen pflegen</li><li>Duft: dezent, 2–3 Sprüher</li></ul>'],
  ['Style', '<p>Die Passform zählt mehr als die Marke. Shirts sollen an der Schulter sitzen und nicht zu lang sein. Bei der V-Form helfen eng sitzende Basics in Schwarz, Weiß, Navy, Oliv und Grau.</p>'],
  ['Mindset (Goggins)', '<ul class="info"><li><b>Accountability Mirror:</b> sei brutal ehrlich zu dir selbst</li><li><b>40-%-Regel:</b> Wenn du denkst, du bist fertig, bist du erst bei 40 %</li><li><b>Cookie Jar:</b> Wenn es hart wird, erinnere dich an vergangene Siege</li><li>Motivation kommt und geht. Disziplin bleibt.</li></ul>'],
];
const TIPS = [
  'Seitheben ist die wichtigste Übung für breite Schultern. Lieber 20 saubere Wdh mit leichtem Gewicht als 8 mit Schwung.',
  'Sonnencreme ist das beste Anti-Aging-Produkt, das es gibt – auch im Winter.',
  'Wenn deine 15-kg-Hanteln zu leicht werden: 3 Sekunden runter, 1 Sekunde Pause. Das ist auch Progressive Overload.',
  'Schlaf ist dein stärkstes Supplement. Gleiche Schlafzeiten, auch am Wochenende.',
  'Protein bei jeder Mahlzeit: Eier, Quark, Skyr, Hähnchen, Thunfisch, Linsen.',
  'Nie Glycolic und Salicylic am selben Abend – deine Haut würde es dir übel nehmen.',
  'Handstand üben, wenn du frisch bist – nicht nach dem schweren Training.',
  'Wieg dich morgens nach dem Klo, vor dem Essen. Nur der Wochenschnitt zählt.',
  'Schultern zurück, Kinn leicht rein, Brust offen. Haltung kostet nichts und wirkt sofort.',
  'Bei Mischhaut: Salicylic nur auf die fettige T-Zone, die Wangen brauchen das oft nicht.',
  'Ein Muscle-up ist vor allem ein explosiver Klimmzug. Trainier die Höhe, nicht den Schwung.',
  'Die 40-%-Regel: Wenn du denkst, du bist am Ende, hast du noch 60 % im Tank.',
  'Wasser bringt dir mehr für die Haut als jede Creme. Ziel: 3 Liter.',
  'Ein frischer Haarschnitt ist der schnellste Glow-Up, den es gibt.',
  'Kreatin-Monohydrat (3–5 g/Tag) ist das am besten erforschte Supplement für Kraft & Muskeln.',
];

/* ---------- Ränge: Bronze → Legende ---------- */
const TIERS = [
  { n: 'Bronze', c: '#d08a4a', c2: '#7a4a1e' }, { n: 'Silber', c: '#dfe5ee', c2: '#7d8795' },
  { n: 'Gold', c: '#ffd257', c2: '#b8860b' }, { n: 'Platin', c: '#5ee0d0', c2: '#1f8f84' },
  { n: 'Diamant', c: '#86b6ff', c2: '#3a5bd9' }, { n: 'Master', c: '#c88bff', c2: '#6d28d9' },
  { n: 'Legende', c: '#ff6b86', c2: '#ffb347' },
];
const TH = [0, 500, 1200, 2000, 3000, 4200, 5600, 7200, 9000, 11000, 13500, 16000, 19000, 22500, 26000, 32000, 45000];
const RANKS = [];
(() => { let i = 0; for (let t = 0; t < 5; t++) for (const sub of ['III', 'II', 'I']) RANKS.push({ tier: t, sub, n: `${TIERS[t].n} ${sub}`, xp: TH[i++] });
  RANKS.push({ tier: 5, sub: '', n: 'Master', xp: TH[i++] }); RANKS.push({ tier: 6, sub: '', n: 'Legende', xp: TH[i++] }); })();
const rankOf = xp => { let i = 0; RANKS.forEach((r, j) => { if (xp >= r.xp) i = j; }); return i; };
function badge(i, size = 44) {
  const r = RANKS[i], t = TIERS[r.tier], id = `bg${i}_${size}`;
  const label = r.sub || (r.tier === 5 ? 'M' : '★');
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.c}"/><stop offset="1" stop-color="${t.c2}"/></linearGradient></defs>
    <path d="M24 3 42 10.5V25c0 10-8 17-18 20C14 42 6 35 6 25V10.5Z" fill="url(#${id})" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>
    <path d="M24 8 37 13.5V25c0 7.5-5.8 12.8-13 15.2C16.8 37.8 11 32.5 11 25V13.5Z" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>
    <text x="24" y="${r.sub ? 30 : 31}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${r.sub.length > 2 ? 11 : 13}" font-weight="900" fill="#0b0d12">${label}</text></svg>`;
}

/* =========================================================
   Tagesaufgaben + XP
   ========================================================= */
function targets() {
  const p = S.profile; if (!p) return null;
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'w' ? -161 : 5);
  const tdee = bmr * p.activity;
  const kcal = Math.round((tdee + (+p.surplus || 0)) / 10) * 10;
  return { kcal, protein: Math.round(p.weight * 2), tdee: Math.round(tdee) };
}
const foodSum = D => D.foods.reduce((a, f) => ({ k: a.k + (+f.kcal || 0), p: a.p + (+f.p || 0) }), { k: 0, p: 0 });
const skinDone = (D, which, n) => Array.from({ length: n }, (_, i) => !!D.skin[which][i]).every(Boolean);

function tasksFor(k) {
  const wd = dateOf(k).getDay(), D = dayRO(k), T = targets(), F = foodSum(D), st = S.settings;
  const list = [
    { id: 'workout', label: 'Workout', sub: PLAN[wd].name, xp: 50, done: !!D.wo.done, go: 'training' },
    { id: 'skin_am', label: 'Skincare morgens', xp: 15, done: skinDone(D, 'am', AM.length), go: 'skin' },
    { id: 'skin_pm', label: 'Skincare abends', sub: activeFor(k).n, xp: 15, done: skinDone(D, 'pm', 5), go: 'skin' },
    { id: 'water', label: `Wasser: ${(st.waterGoal / 1000).toLocaleString('de')} L`, sub: `${D.water} ml getrunken`, xp: 15, done: D.water >= st.waterGoal, go: 'w-water' },
    { id: 'sleep', label: `Schlaf: mind. ${String(st.sleepGoal).replace('.', ',')} h`, sub: D.sleep != null ? `${String(D.sleep).replace('.', ',')} h eingetragen` : 'noch nicht eingetragen', xp: 15, done: D.sleep != null && D.sleep >= st.sleepGoal, go: 'w-sleep' },
    { id: 'kcal', label: 'Kalorienziel (±10 %)', sub: T ? `${F.k} / ${T.kcal} kcal` : 'Profil anlegen', xp: 15, done: !!T && F.k >= T.kcal * 0.9 && F.k <= T.kcal * 1.1, go: 'food' },
    { id: 'protein', label: 'Proteinziel', sub: T ? `${F.p} / ${T.protein} g` : 'Profil anlegen', xp: 15, done: !!T && F.p >= T.protein, go: 'food' },
    { id: 'posture', label: 'Haltung 3× gecheckt', sub: `${D.posture.filter(Boolean).length}/3`, xp: 10, done: D.posture.every(Boolean), go: 'w-posture' },
    { id: 'goggins', label: 'Hard Thing (Goggins)', sub: GOGGINS[hash(k) % GOGGINS.length], xp: 20, done: !!D.tasks.goggins, manual: true },
  ];
  if (wd === 0) list.push({ id: 'photo', label: 'Wöchentliches Progress-Foto', sub: 'Gesicht + Körper', xp: 30, done: !!D.tasks.photo, go: 'progress' });
  return list;
}
function dayStats(k) {
  const ts = tasksFor(k), done = ts.filter(t => t.done);
  const all = done.length === ts.length;
  const xp = done.reduce((a, t) => a + t.xp, 0) + (all ? 50 : 0);
  return { xp, all, pct: done.length / ts.length, done: done.length, total: ts.length };
}
function computeXP() {
  let xp = 0, run = 0;
  const keys = Object.keys(S.days).sort(), end = today();
  if (keys.length) {
    for (let k = keys[0]; k <= end; k = addDays(k, 1)) {
      const st = S.days[k] ? dayStats(k) : null;
      if (st) xp += st.xp;
      if (st && st.pct >= 0.7) { run++; xp += Math.min(run, 30) * 2; }   // Streak-Bonus
      else if (k !== end) run = 0;
    }
  }
  for (const s of SKILLS) xp += (S.skills[s.id] || 0) * 100;
  return { xp, streak: run };
}

/* =========================================================
   Rendering
   ========================================================= */
let tab = 'heute', trainWd = null, photoType = 'face', cmpA = null, cmpB = null, recents = [];
const view = $('#view');

function ring(p, label, sub = '') {
  const r = 34, c = 2 * Math.PI * r, o = c * (1 - clamp(p, 0, 1));
  return `<svg class="ring" width="88" height="88" viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="rbg"/>
  <circle cx="42" cy="42" r="${r}" class="rfg" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}" transform="rotate(-90 42 42)"/>
  <text x="42" y="${sub ? 44 : 48}" text-anchor="middle">${label}</text>${sub ? `<text x="42" y="58" text-anchor="middle" style="font-size:9px;fill:#8a93a6;font-weight:600">${sub}</text>` : ''}</svg>`;
}

function renderHud() {
  const { xp, streak } = computeXP(), i = rankOf(xp), r = RANKS[i], nx = RANKS[i + 1], t = TIERS[r.tier];
  document.documentElement.style.setProperty('--acc', t.c);
  document.documentElement.style.setProperty('--acc2', t.c2);
  const prog = nx ? (xp - r.xp) / (nx.xp - r.xp) : 1;
  $('#hud').innerHTML = `${badge(i, 42)}
    <div class="rk"><div class="rn">${r.n}<span>${nx ? `${xp - r.xp} / ${nx.xp - r.xp} XP → ${nx.n}` : `${xp} XP · MAX`}</span></div>
    <div class="xpbar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div></div>
    <div class="streak">🔥${streak}<small>Streak</small></div>`;
  if (i > S.lastRank) { S.lastRank = i; save(); showRankUp(i); }
  else if (i < S.lastRank) { S.lastRank = i; save(); }
  return xp;
}

function render() {
  renderHud();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  view.innerHTML = ({ heute: viewHeute, training: viewTraining, food: viewFood, skin: viewSkin, progress: viewProgress })[tab]();
  if (tab === 'progress') loadPhotos();
}

/* ---------- HEUTE ---------- */
function installHint() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone || S.hideInstall) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<section class="card notice"><h2>📲 Als App installieren</h2>
    <p class="small">${ios ? 'In Safari unten auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.' : 'Im Browser-Menü <b>⋮</b> → <b>App installieren</b> bzw. <b>Zum Startbildschirm hinzufügen</b>.'}
    Dann läuft es wie eine echte App, auch offline, und deine Daten bleiben sicher gespeichert.</p>
    <button class="btn sec" data-act="hideInstall">Verstanden</button></section>`;
}
function viewHeute() {
  const k = today(), D = dayRO(k), st = dayStats(k), ts = tasksFor(k), sg = S.settings;
  return `${installHint()}
  <section class="card hero"><div><div class="muted">${fmtDate(k)}</div><h1>Daily Quests</h1>
    <div class="muted small">${st.done}/${st.total} erledigt · ${st.xp} XP heute</div></div>
    ${ring(st.pct, st.all ? '✓' : Math.round(st.pct * 100) + '%')}</section>
  <section class="card"><ul class="quests">${ts.map(t => `
    <li class="quest ${t.done ? 'done' : ''}" data-act="${t.manual ? 'toggleTask' : 'go'}" data-id="${t.id}" data-go="${t.go || ''}">
      <span class="chk"></span><span class="ql"><b>${esc(t.label)}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</span><span class="xp">+${t.xp}</span></li>`).join('')}
  </ul>${st.all ? '<div class="perfect">PERFECT DAY · +50 XP</div>' : '<p class="muted small">Alle Quests erledigt = +50 XP Perfect-Day-Bonus. Ab 70 % läuft deine Streak weiter.</p>'}</section>

  <section class="card" id="w-water"><h2>💧 Wasser</h2>
    <div class="big">${(D.water / 1000).toLocaleString('de', { minimumFractionDigits: 2 })} <small class="muted" style="font-size:15px">/ ${(sg.waterGoal / 1000).toLocaleString('de')} L</small></div>
    <div class="bar"><i style="width:${pct(D.water, sg.waterGoal)}%"></i></div>
    <div class="pbtns"><button data-act="water" data-v="-250">−250</button><button data-act="water" data-v="250">+250 ml</button><button data-act="water" data-v="500">+500 ml</button></div></section>

  <div class="grid2">
    <section class="card" id="w-sleep"><h2>😴 Schlaf</h2><div class="muted small">letzte Nacht</div>
      <div class="stepper"><button data-act="sleep" data-v="-0.5">−</button><span class="big">${D.sleep != null ? String(D.sleep).replace('.', ',') : '–'}<small class="muted" style="font-size:13px"> h</small></span><button data-act="sleep" data-v="0.5">+</button></div></section>
    <section class="card" id="w-posture"><h2>🧍 Haltung</h2><div class="muted small">Schultern zurück, Kinn rein, Zunge am Gaumen</div>
      <div class="pbtns">${['Früh', 'Mittag', 'Abend'].map((l, i) => `<button class="${D.posture[i] ? 'on' : ''}" data-act="posture" data-i="${i}">${l}</button>`).join('')}</div></section>
  </div>
  <section class="card tip"><h2>💡 Tipp des Tages</h2><p>${TIPS[hash(k + 't') % TIPS.length]}</p></section>`;
}

/* ---------- TRAINING ---------- */
// Trainingsblöcke: 5 Wochen Aufbau + 1 Woche Deload, dann nächster Block
const mondayOf = k => addDays(k, -((dateOf(k).getDay() + 6) % 7));
const progWeek = (k = today()) => Math.max(0, Math.round((dateOf(mondayOf(k)) - dateOf(mondayOf(S.start))) / (7 * 864e5))) + 1;
const blockWeek = k => ((progWeek(k) - 1) % 6) + 1;
const isDeload = k => blockWeek(k) === 6;
// Letzte echte Session einer Übung (Deload-Wochen zählen nicht für die Steigerung)
function lastLog(id, before) {
  const keys = Object.keys(S.days).filter(k => k < before && !isDeload(k)).sort().reverse();
  for (const k of keys) {
    const sets = (S.days[k].wo || {})[id];
    if (sets && sets.some(s => s && s.r !== '' && s.r != null)) return { k, sets: sets.filter(s => s && s.r !== '' && s.r != null) };
  }
  return null;
}
function unitOf(e) { return e.t === 'time' ? 's' : e.t === 'min' ? 'min' : 'Wdh'; }
function suggestion(id, k, nSets) {
  const e = EX[id], last = lastLog(id, k);
  if (isDeload(k)) return e.t === 'min' ? '🔋 Deload: locker, gern etwas kürzer.' : `🔋 Deload: gleiches Gewicht/Stufe wie zuletzt, nur ${nSets} ${nSets === 1 ? 'Satz' : 'Sätze'}, 3–4 Wdh vor Versagen aufhören.`;
  if (e.t === 'min') return last ? `Letztes Mal ${last.sets[0].r} min → heute mindestens gleich viel.` : '';
  if (!last) return `Erste Session: wähl Gewicht/Stufe so, dass du ${e.r[0]}–${e.r[1]} ${unitOf(e)} schaffst (1–2 vor Versagen).`;
  // Double Progression: Alle geplanten Sätze am oberen Ende → schwerer machen
  const allTop = last.sets.length >= setsFor(id, last.k) && last.sets.every(s => num(s.r) >= e.r[1]);
  const w = Math.max(0, ...last.sets.map(s => num(s.w)));
  if (e.t === 'kg') {
    if (!allTop) return `🎯 Ziel: ${w || '–'} kg, pro Satz +1 Wdh gegenüber letztem Mal.`;
    return w >= 15 ? '⬆ Alle Sätze oben mit 15 kg: Tempo 3 s runter + Pause, oder Wdh-Bereich bis 25.' : `⬆ Steigern: nächste Hantelstufe (~${(w + 2).toLocaleString('de')} kg).`;
  }
  if (e.t === 'bw') {
    if (!allTop) return '🎯 Ziel: +1 Wdh gegenüber letztem Mal.';
    return w >= 4 ? '⬆ Mit Weste alle Sätze oben: nächste Progressionsstufe oder langsameres Tempo.' : '⬆ Steigern: Weste (4 kg) an oder nächste Stufe.';
  }
  return allTop ? '⬆ Alle Sätze oben: nächste Stufe im Skill-Baum.' : '🎯 Ziel: +5 s pro Satz.';
}
function skillLine(e) {
  if (!e.sk) return '';
  const s = SKILLS.find(x => x.id === e.sk), lv = S.skills[s.id] || 0, max = s.steps.length;
  if (lv >= max) return `<div class="skl">🤸 ${s.n} gemeistert. Bleib dran mit Volumen und sauberer Form.</div>`;
  return `<div class="skl">🤸 Trainiere heute: <b>${s.steps[lv]}</b> (Stufe ${lv + 1}/${max}). Geschafft? Hak es unten im Skill-Baum ab.</div>`;
}
// Rekord-Check: mehr Wdh als je zuvor bei gleichem oder höherem Gewicht
function checkPR(id, s) {
  const e = EX[id]; if (e.t === 'min' || s.r === '' || s.r == null) return;
  const k = today(), w = num(s.w); let any = false, best = null;
  for (const dk of Object.keys(S.days)) {
    if (dk >= k) continue;
    for (const p of ((S.days[dk].wo || {})[id] || [])) {
      if (!p || p.r === '' || p.r == null) continue;
      any = true; if (num(p.w) >= w) best = Math.max(best ?? 0, num(p.r));
    }
  }
  if (!any) return;
  if (best === null && w > 0) toast(`🏆 Neuer Rekord: ${e.n} mit ${w} kg!`);
  else if (best !== null && num(s.r) > best) toast(`🏆 Rekord: ${e.n} ${s.r} ${unitOf(e)}${w ? ` × ${w} kg` : ''}!`);
  else return;
  if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
}
function viewTraining() {
  const k = today(), twd = dateOf(k).getDay(); if (trainWd == null) trainWd = twd;
  const isToday = trainWd === twd, P = PLAN[trainWd], D = dayRO(k);
  const mon = addDays(k, -((twd + 6) % 7));
  const week = [1, 2, 3, 4, 5, 6, 0].map((wd, i) => {
    const dk = addDays(mon, i), ok = S.days[dk] && S.days[dk].wo && S.days[dk].wo.done;
    return `<button class="wd ${wd === twd ? 'today' : ''} ${wd === trainWd ? 'sel' : ''} ${ok ? 'ok' : ''}" data-act="trainDay" data-wd="${wd}">${WDS[wd]}<b>${PLAN[wd].tag}</b></button>`;
  }).join('');
  const deload = isDeload(k), bw = blockWeek(k), block = Math.ceil(progWeek(k) / 6);
  const exHtml = planEx(trainWd).map(({ id, sets: planned }) => {
    const e = EX[id], last = lastLog(id, isToday ? k : '9999'), sets = (D.wo[id] || []);
    const n = e.t === 'min' ? 1 : (deload && isToday ? Math.max(1, Math.ceil(planned / 2)) : planned);
    const lastTxt = last && e.t !== 'min' ? `Letztes Mal (${shortDate(last.k)}): ${last.sets.map(s => `${s.r}${e.t === 'time' ? 's' : ''}${num(s.w) ? '×' + s.w + 'kg' : ''}`).join(' · ')}` : '';
    let inputs = '';
    if (isToday) {
      if (e.t === 'min') inputs = `<div class="sets"><div class="set one"><span>min</span><input type="number" inputmode="numeric" placeholder="Minuten" value="${esc(sets[0]?.r ?? '')}" data-ex="${id}" data-set="0" data-f="r"></div></div>`;
      else inputs = `<div class="sets">${Array.from({ length: n }, (_, i) => `<div class="set"><span>${i + 1}</span>
          <input type="number" inputmode="numeric" placeholder="${e.t === 'time' ? 'Sek.' : 'Wdh'}" value="${esc(sets[i]?.r ?? '')}" data-ex="${id}" data-set="${i}" data-f="r">
          <input type="number" inputmode="decimal" step="0.5" placeholder="${e.t === 'kg' ? 'kg' : '+kg Weste'}" value="${esc(sets[i]?.w ?? '')}" data-ex="${id}" data-set="${i}" data-f="w"></div>`).join('')}</div>`;
    }
    return `<div class="ex"><div class="exh"><b>${e.v ? '<span class="vtag" title="V-Form">V</span>' : ''}${e.n}</b><span>${e.t === 'min' ? `${e.r[0]}–${e.r[1]} min` : `${n} × ${e.r[0]}–${e.r[1]} ${unitOf(e)}`}</span></div>
      <div class="cue">${e.cue}</div>${skillLine(e)}${lastTxt ? `<div class="last">${lastTxt}</div>` : ''}
      ${isToday ? `<div class="sug">${suggestion(id, k, n)}</div>` : ''}${inputs}</div>`;
  }).join('');
  return `<div class="week">${week}</div>
  ${deload ? `<section class="card notice"><h2>🔋 Deload-Woche</h2><p class="small">Woche 6 von 6: halb so viele Sätze, gleiche Gewichte, nicht bis ans Limit. Jetzt erholt sich dein Körper von den letzten 5 Wochen. Genau in diesen Phasen wachsen die Muskeln. Nächste Woche startet Block ${block + 1}, und du bist stärker als vorher.</p></section>` : ''}
  <section class="card"><div class="muted small">${isToday ? 'Heute' : WD[trainWd] + ' (Vorschau)'} · Block ${block} · Woche ${bw}/6${deload ? ' · Deload' : ''}</div><h1>${P.name}</h1>
    <div class="warm">🔥 <b>Aufwärmen (5 Min):</b> ${WARM[WARM_BY_DAY[trainWd]]}</div>
    ${isToday ? `<div class="timers"><button data-act="rest" data-v="60">Pause 60 s</button><button data-act="rest" data-v="90">90 s</button><button data-act="rest" data-v="120">120 s</button></div>` : ''}
    ${exHtml}
    ${isToday ? `<button class="btn full ${D.wo.done ? 'sec' : ''}" data-act="finishWo">${D.wo.done ? '✓ Erledigt – rückgängig machen' : 'Workout abschließen · +50 XP'}</button>` : ''}
  </section>
  <section class="card"><h2>🤸 Skill-Baum</h2><p class="muted small">Tipp auf den nächsten Schritt, wenn du ihn geschafft hast: +100 XP pro Stufe.</p>
    ${SKILLS.map(s => { const lv = S.skills[s.id] || 0, max = s.steps.length; return `<div class="skill"><div class="skh"><b>${s.n}</b><span class="xp">${lv}/${max}</span></div>
      <div class="pips">${s.steps.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row">${lv < max ? `<button class="btn sec nextstep" data-act="skillUp" data-id="${s.id}">✓ ${s.steps[lv]}</button>` : '<div class="perfect">GEMEISTERT</div>'}
      ${lv > 0 ? `<button class="chip" style="flex:0" data-act="skillDown" data-id="${s.id}">↶</button>` : ''}</div>
      ${lv > 0 ? `<div class="muted small" style="margin-top:6px">Geschafft: ${s.steps[lv - 1]}</div>` : ''}</div>`; }).join('')}
  </section>
  <section class="card"><h2>📘 So funktioniert dein Plan</h2><ul class="info small">
    <li><b>V-Form-Fokus</b> (Übungen mit <span class="vtag">V</span>): ca. 24 harte Sätze pro Woche für Rücken/Lat (Breite), 11 Sätze Seitheben an 3 Tagen (Schulterbreite) und 11 Sätze Überkopfdrücken (HSPU). Das ist deutlich mehr als für jeden anderen Muskel. So entsteht der Schwimmer-Look.</li>
    <li><b>Mo Push / Di Pull / Mi Beine / Fr Upper / Sa Beine + Muscle-Up:</b> jeder Muskel 2× pro Woche, 10–20 harte Sätze</li>
    <li><b>Do & So (Goggins-Tage):</b> Cardio, Ruck mit Weste, Handstand & Mobility. Du trainierst 7×, aber die Muskeln erholen sich trotzdem.</li>
    <li><b>Blöcke:</b> 5 Wochen steigern, dann 1 Deload-Woche. Das verhindert Übertraining und Plateaus, gerade bei 7 Trainingstagen pro Woche.</li>
    <li><b>Skills:</b> Bei HSPU, Handstand, L-Sit und Muscle-Up zeigt dir die App deine aktuelle Stufe aus dem Skill-Baum.</li>
    <li><b>Rekorde:</b> Wenn du mehr Wdh oder mehr Gewicht schaffst als je zuvor, gibt's eine 🏆-Meldung.</li>
    <li><b>Double Progression:</b> Erst alle Sätze bis ans obere Ende der Wdh-Zahl bringen, dann schwerer machen (Gewicht, Weste oder nächste Stufe). Die App sagt dir bei jeder Übung, was dran ist.</li>
    <li>Wenn die 15 kg zu leicht werden: langsamer (3 s runter), Pausen unten, einbeinig/einarmig, höhere Wdh</li>
    <li>Pausen: 2 Min bei schweren Übungen, 60–90 s bei Isolation</li></ul></section>`;
}

/* ---------- KALORIEN ---------- */
function recentFoods() {
  const map = new Map();
  Object.keys(S.days).sort().slice(-30).forEach(k => (S.days[k].foods || []).forEach(f => {
    const key = f.n.toLowerCase(); const m = map.get(key) || { ...f, c: 0 }; m.c++; m.kcal = f.kcal; m.p = f.p; map.set(key, m);
  }));
  return [...map.values()].sort((a, b) => b.c - a.c).slice(0, 12);
}
function weightChart() {
  const w = S.weights.slice(-14); if (w.length < 2) return '';
  const ys = w.map(x => x.kg), mn = Math.min(...ys) - 0.5, mx = Math.max(...ys) + 0.5;
  const pts = w.map((x, i) => `${(i / (w.length - 1) * 300).toFixed(1)},${(90 - (x.kg - mn) / (mx - mn) * 80).toFixed(1)}`).join(' ');
  return `<svg viewBox="-6 0 312 100" style="width:100%;height:110px;margin-top:8px"><polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${w.map((x, i) => `<circle cx="${(i / (w.length - 1) * 300).toFixed(1)}" cy="${(90 - (x.kg - mn) / (mx - mn) * 80).toFixed(1)}" r="3.5" fill="var(--acc)"/>`).join('')}</svg>`;
}
function weightTrend() {
  const w = S.weights; if (w.length < 2) return 'Wieg dich 1–2× pro Woche morgens nüchtern.';
  const last = w[w.length - 1], first = w.find(x => (dateOf(last.d) - dateOf(x.d)) / 864e5 <= 28) || w[0];
  const days = (dateOf(last.d) - dateOf(first.d)) / 864e5; if (days < 6) return 'Noch zu wenig Daten für einen Trend. Trag mindestens eine Woche lang ein.';
  const perWeek = (last.kg - first.kg) / days * 7, s = perWeek.toLocaleString('de', { maximumFractionDigits: 2, signDisplay: 'always' });
  if (perWeek > 0.35) return `Trend: ${s} kg/Woche – zu schnell, da kommt Fett dazu. Iss ca. 150 kcal weniger am Tag.`;
  if (perWeek < 0.05) return `Trend: ${s} kg/Woche – zu langsam für Lean Bulk. Iss ca. 150 kcal mehr am Tag.`;
  return `Trend: ${s} kg/Woche – perfekter Lean Bulk. Weiter so!`;
}
function viewFood() {
  const k = today(), D = dayRO(k), T = targets(), F = foodSum(D);
  recents = recentFoods();
  return `${T ? `<section class="card hero"><div style="flex:1"><div class="muted">Heute gegessen</div><h1>${F.k} <small>/ ${T.kcal} kcal</small></h1>
      <div class="bar"><i style="width:${pct(F.p, T.protein)}%"></i></div><div class="muted small">Protein ${F.p} / ${T.protein} g</div></div>
      ${ring(F.k / T.kcal, String(Math.abs(T.kcal - F.k)), F.k > T.kcal ? 'drüber' : 'übrig')}</section>`
    : `<section class="card notice"><h2>Profil fehlt</h2><p>Leg dein Profil an, damit ich dein Kalorien- und Proteinziel berechnen kann.</p><button class="btn" data-act="profile">Profil anlegen</button></section>`}
  <section class="card"><h2>➕ Essen eintragen</h2>
    <div class="form3"><input id="fName" placeholder="z. B. Haferflocken" autocomplete="off"><input id="fKcal" type="number" inputmode="numeric" placeholder="kcal"><input id="fProt" type="number" inputmode="numeric" placeholder="Prot. g"></div>
    <button class="btn full" style="margin-top:8px" data-act="addFood">Hinzufügen</button>
    ${recents.length ? `<h3>Schnell hinzufügen</h3><div class="chips">${recents.map((f, i) => `<button class="chip" data-act="quickFood" data-i="${i}">${esc(f.n)} · ${f.kcal}</button>`).join('')}</div>` : ''}
  </section>
  <section class="card"><h2>Heute</h2>${D.foods.length ? `<ul class="flist">${D.foods.map((f, i) => `<li><span class="fn">${esc(f.n)}<small>${f.kcal} kcal · ${f.p || 0} g Protein</small></span><button class="del" data-act="delFood" data-i="${i}" aria-label="Löschen">×</button></li>`).join('')}</ul>` : '<p class="muted">Noch nichts eingetragen.</p>'}</section>
  <section class="card"><h2>⚖️ Körpergewicht</h2>
    <div class="row"><input id="wKg" type="number" inputmode="decimal" step="0.1" placeholder="kg heute"><button class="btn" style="flex:0 0 auto" data-act="addWeight">Speichern</button></div>
    ${weightChart()}<p class="small">${weightTrend()}</p>
    ${S.weights.length ? `<div class="muted small">Zuletzt: ${S.weights.slice(-4).reverse().map(x => `${shortDate(x.d)}: ${x.kg} kg`).join(' · ')}</div>` : ''}
  </section>
  ${T ? `<section class="card"><h2>Dein Ziel</h2><p class="small">Bedarf ca. <b>${T.tdee} kcal</b> · Ziel <b>${T.kcal} kcal</b> (${S.profile.surplus >= 0 ? '+' : ''}${S.profile.surplus}) · Protein <b>${T.protein} g</b> (2 g/kg).</p>
    <p class="muted small">Das Ziel ist eine Schätzung. Die Waage zeigt dir, ob es stimmt. Pass es nach 2–3 Wochen an.</p><button class="btn sec" data-act="profile">Profil bearbeiten</button></section>` : ''}`;
}

/* ---------- SKIN ---------- */
function skinStreak() {
  let n = 0, k = today();
  const full = k2 => { const D = dayRO(k2); return skinDone(D, 'am', AM.length) && skinDone(D, 'pm', pmSteps(k2).length); };
  if (!full(k)) k = addDays(k, -1);
  while (full(k)) { n++; k = addDays(k, -1); }
  return n;
}
function viewSkin() {
  const k = today(), D = dayRO(k), wd = dateOf(k).getDay(), pm = pmSteps(k), ramp = skinRamp(k), mon = mondayOf(k);
  const list = (arr, which) => arr.map((s, i) => `<div class="step ${D.skin[which][i] ? 'done' : ''} ${s.hl ? 'hl' : ''}" data-act="skin" data-w="${which}" data-i="${i}">
    <span class="chk"></span><span class="ql"><b>${i + 1}. ${s.n}</b><small>${s.d}</small></span></div>`).join('');
  return `<section class="card hero"><div><div class="muted">Mischhaut · The Ordinary</div><h1>Skincare</h1><div class="muted small">Heute Abend: <b>${activeFor(k).n}</b></div></div>
    <div class="streak" style="font-size:22px">🔥${skinStreak()}<small>Tage</small></div></section>
  ${ramp ? `<section class="card notice"><h2>🌱 Einstiegsphase (bis ${shortDate(addDays(S.start, 13))})</h2>
    <p class="small">Die ersten 2 Wochen nur 1× Salicylic (Mo) und 1× Glycolic (Do) pro Woche, damit sich deine Haut an die Säuren gewöhnt. Danach schaltet die App automatisch auf den vollen Plan um.</p>
    <button class="btn sec" data-act="skinFull">Ich nutze die Säuren schon länger → voller Plan</button></section>` : ''}
  <section class="card"><h2>☀️ Morgens <span class="xp">+15</span></h2>${list(AM, 'am')}
    <p class="muted small">Zwischen den Schritten ca. 30–60 s einziehen lassen. Niacinamide nur dünn auftragen, sonst krümelt die Sonnencreme.</p></section>
  <section class="card"><h2>🌙 Abends <span class="xp">+15</span></h2>${list(pm, 'pm')}
    <p class="muted small">Die Säure auf komplett trockene Haut, dann 1–2 Min warten, bevor HA kommt.</p></section>
  <section class="card"><h2>Wochenplan Säuren (abends)${ramp ? ' · Einstieg' : ''}</h2>
    <div class="sched">${[0, 1, 2, 3, 4, 5, 6].map(i => { const dk = addDays(mon, i), d = dateOf(dk).getDay(); return `<div class="${d === wd ? 't' : ''}">${WDS[d]}<b>${ACTIVE[actKey(dk)].short}</b></div>`; }).join('')}</div>
    <p class="muted small">${ramp ? 'Ab Woche 3: Mo + Do Salicylic, Mi + Sa Glycolic, Rest Pause.' : 'Wenn deine Haut nach 4 Wochen ruhig ist, kannst du Salicylic an einem Pausentag ergänzen. Bei Reizung lieber eine Säure-Nacht streichen.'}</p></section>
  <section class="card"><h2>⚠️ Regeln</h2><ul class="info small">
    <li><b>Nie Glycolic + Salicylic am selben Abend</b>, das reizt die Haut und zerstört die Hautbarriere</li>
    <li>Säuren nur abends. Morgens ist Niacinamide dran, so kommt sich nichts in die Quere.</li>
    <li>SPF jeden Morgen, auch bei Wolken. AHA/BHA machen die Haut sonnenempfindlicher.</li>
    <li>Brennen, Schuppen oder Rötungen: 3–4 Tage nur Cleanser, HA und Creme</li>
    <li>Ein neues Produkt immer erst 2 Tage hinterm Ohr / am Kiefer testen</li>
    <li>Kissenbezug 1–2× pro Woche wechseln, Handy-Display abwischen</li></ul></section>
  <section class="card"><h2>💡 Was ich dir noch empfehlen würde</h2><ul class="info small">
    <li><b>Retinoid (z. B. Adapalen 0,1 % Gel aus der Apotheke):</b> das stärkste Mittel gegen Pickel, Poren und für glattere Haut. Fang erst damit an, wenn die Routine 4–6 Wochen ruhig läuft. Dann an 2 Pausen-Abenden, nie zusammen mit AHA/BHA.</li>
    <li><b>Lippenpflege mit SPF</b>: gepflegte Lippen werden völlig unterschätzt</li>
    <li>Du hast schon sehr viele Wirkstoffe. Weniger ist mehr, kauf erst mal nichts Neues außer evtl. dem Retinoid.</li></ul></section>`;
}

/* ---------- RANG / FORTSCHRITT ---------- */
function viewProgress() {
  const { xp, streak } = computeXP(), i = rankOf(xp), r = RANKS[i], nx = RANKS[i + 1];
  const last7 = Array.from({ length: 7 }, (_, j) => addDays(today(), j - 6));
  const sc = last7.map(k => S.days[k] ? dayStats(k).pct : 0), avg = Math.round(sc.reduce((a, b) => a + b, 0) / 7 * 100);
  return `<section class="card rankhero">${badge(i, 110)}<h1>${r.n}</h1>
    <div class="muted">${xp.toLocaleString('de')} XP gesamt${nx ? ` · noch ${(nx.xp - xp).toLocaleString('de')} bis ${nx.n}` : ' · höchster Rang!'}</div>
    <div class="xpbar" style="margin-top:12px"><i style="width:${nx ? pct(xp - r.xp, nx.xp - r.xp) : 100}%"></i></div>
    <p class="small muted">🔥 ${streak} Tage Streak (Streak-Bonus: +2 XP pro Streak-Tag, max. +60/Tag)</p></section>
  <section class="card"><h2>Wochen-Score: ${avg} %</h2>
    <div class="bars">${last7.map((k, j) => `<div><i style="height:${Math.max(3, sc[j] * 100)}%"></i>${WDS[dateOf(k).getDay()]}</div>`).join('')}</div></section>
  <section class="card"><h2>📸 Progress-Fotos</h2>
    <div class="seg"><button class="${photoType === 'face' ? 'on' : ''}" data-act="ptype" data-v="face">Gesicht</button><button class="${photoType === 'body' ? 'on' : ''}" data-act="ptype" data-v="body">Körper</button></div>
    <button class="btn full" data-act="camera">📷 Neues ${photoType === 'face' ? 'Gesichts' : 'Körper'}-Foto</button>
    <p class="muted small">Gleiches Licht, gleiche Uhrzeit, gleiche Pose. Das letzte Foto wird transparent über die Kamera gelegt, damit du die Pose genau triffst. Die Fotos bleiben nur auf deinem Handy.</p>
    <div id="photoArea" class="muted small">Lade Fotos …</div></section>
  <section class="card"><h2>🏆 Ränge</h2><ul class="ranks">${RANKS.map((rk, j) => `<li class="${j < i ? 'got' : ''} ${j === i ? 'cur' : ''}">${badge(j, 30)}<b>${rk.n}</b><span>${rk.xp.toLocaleString('de')} XP</span></li>`).join('')}</ul>
    <p class="muted small">XP gibt's für: Quests (10–50), Perfect Day (+50), Streak-Bonus, Skill-Stufen (+100). Wenn du einen Haken wieder rausnimmst, sind die XP auch wieder weg. Schummeln bringt also nichts. 😉</p></section>
  <section class="card"><h2>📖 Looksmaxxing-Guide</h2>${GUIDE.map(([t, b]) => `<details><summary>${t}</summary>${b}</details>`).join('')}</section>
  <section class="card"><h2>⚙️ Einstellungen & Backup</h2>
    <button class="btn sec full" data-act="profile">Profil & Ziele bearbeiten</button>
    <button class="btn sec full" data-act="export" data-photos="1">Backup speichern (mit Fotos)</button>
    <button class="btn sec full" data-act="export">Backup speichern (ohne Fotos)</button>
    <label class="btn sec full">Backup laden<input type="file" id="importFile" accept="application/json,.json" hidden></label>
    <p class="muted small">Alles wird nur auf diesem Handy gespeichert. Mach ab und zu ein Backup, z. B. vor einem Handywechsel.</p>
    <button class="btn danger full" data-act="reset">Alles zurücksetzen</button></section>`;
}

/* =========================================================
   Fotos (IndexedDB)
   ========================================================= */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      const r = indexedDB.open('lm_photos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => { const t = db.transaction('photos', mode), q = fn(t.objectStore('photos')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
  },
  all() { return this.tx('readonly', s => s.getAll()); },
  put(o) { return this.tx('readwrite', s => s.put(o)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
};
async function loadPhotos() {
  const el = $('#photoArea'); if (!el) return;
  let ps; try { ps = (await DB.all()).filter(p => p.type === photoType).sort((a, b) => a.ts - b.ts); } catch (e) { el.textContent = 'Fotos konnten nicht geladen werden.'; return; }
  if (!ps.length) { el.innerHTML = 'Noch keine Fotos. Mach heute dein erstes – in ein paar Wochen wirst du froh sein.'; return; }
  if (!ps.find(p => p.id === cmpA)) cmpA = ps[0].id;
  if (!ps.find(p => p.id === cmpB)) cmpB = ps[ps.length - 1].id;
  const A = ps.find(p => p.id === cmpA), B = ps.find(p => p.id === cmpB);
  const opts = sel => ps.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${shortDate(p.d)}</option>`).join('');
  el.innerHTML = `${ps.length > 1 ? `<h3>Vorher / Nachher</h3>
    <div class="row"><select data-cmp="a">${opts(cmpA)}</select><select data-cmp="b">${opts(cmpB)}</select></div>
    <div class="cmp" id="cmpBox"><img src="${B.data}" alt=""><img id="cmpTop" src="${A.data}" alt="" style="clip-path:inset(0 50% 0 0)"><div class="line" id="cmpLine" style="left:50%"></div>
      <span class="lb l">Vorher · ${shortDate(A.d)}</span><span class="lb r">Nachher · ${shortDate(B.d)}</span></div>
    <input type="range" id="cmpRange" min="0" max="100" value="50">` : ''}
    <h3>Alle Fotos (${ps.length})</h3><div class="gallery">${ps.slice().reverse().map(p => `<button data-act="viewPhoto" data-id="${p.id}"><img src="${p.data}" alt="" loading="lazy"><span>${shortDate(p.d)}</span></button>`).join('')}</div>`;
}
let camStream = null, camFacing = 'user';
async function startCam() {
  stopCam();
  const v = $('#camv'); if (!v) return;
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camFacing, width: { ideal: 1440 }, height: { ideal: 1920 } }, audio: false });
    v.srcObject = camStream; v.classList.toggle('mirror', camFacing === 'user');
  } catch (e) { $('#camErr').textContent = 'Kamera nicht verfügbar. Nutze „Aus Galerie wählen“ oder erlaube den Kamerazugriff.'; }
}
function stopCam() { if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; }
async function openCamera() {
  let ghost = null;
  try { const ps = (await DB.all()).filter(p => p.type === photoType).sort((a, b) => a.ts - b.ts); ghost = ps[ps.length - 1]; } catch (e) { }
  openModal(`<div class="cam"><div class="camwrap"><video id="camv" playsinline autoplay muted></video>
      ${ghost ? `<img id="ghost" src="${ghost.data}" alt="">` : ''}<div class="guide ${photoType}"></div></div>
    <div id="camErr" class="small" style="color:var(--bad);margin-top:6px"></div>
    <div class="camctl"><button data-act="camGhost">${ghost ? 'Geist an/aus' : ''}</button><button class="shutter" data-act="camShot" aria-label="Foto aufnehmen"></button><button data-act="camFlip">Kamera ↺</button></div>
    <label class="btn sec full">Aus Galerie wählen<input type="file" id="camFile" accept="image/*" hidden></label>
    <button class="btn sec full" data-act="closeModal">Abbrechen</button></div>`, true);
  startCam();
}
function drawCover(src, sw, sh, mirror) {
  const W = 900, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), sc = Math.max(W / sw, H / sh), dw = sw * sc, dh = sh * sc;
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', 0.82);
}
async function savePhoto(data) {
  const k = today();
  await DB.put({ id: Date.now() + '_' + Math.random().toString(36).slice(2, 6), type: photoType, d: k, ts: Date.now(), data });
  if (dateOf(k).getDay() === 0) act(() => { dayW(k).tasks.photo = true; });
  closeModal(); cmpB = null; toast('📸 Gespeichert'); render();
}

/* =========================================================
   Modal, Toast, Rank-Up, Timer
   ========================================================= */
const modal = $('#modal');
function openModal(html, raw) { modal.innerHTML = raw ? html : `<div class="sheet">${html}</div>`; modal.hidden = false; }
function closeModal() { stopCam(); modal.hidden = true; modal.innerHTML = ''; }
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1600); }
function showRankUp(i) {
  const r = RANKS[i];
  openModal(`<div class="rankup"><div class="lvl">RANK UP</div>${badge(i, 140)}<h1>${r.n}</h1>
    <p class="muted">Du bist aufgestiegen. Die anderen schlafen, du arbeitest. Bleib hungrig.</p>
    <button class="btn full" data-act="closeModal">Weiter grinden</button></div>`);
  if (navigator.vibrate) navigator.vibrate([80, 60, 160]);
}
let restT = null;
function startRest(sec) {
  clearInterval(restT); const el = $('#rest'); let left = sec; el.hidden = false;
  const tick = () => { el.textContent = `⏱ Pause ${Math.floor(left / 60)}:${pad(left % 60)} · tippen zum Stoppen`; };
  tick();
  restT = setInterval(() => {
    left--; tick();
    if (left <= 0) { clearInterval(restT); el.hidden = true; toast('💪 Nächster Satz!'); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); beep(); }
  }, 1000);
}
$('#rest').addEventListener('click', () => { clearInterval(restT); $('#rest').hidden = true; });
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.value = 0.15; o.start(); o.stop(a.currentTime + 0.35); } catch (e) { } }

/* ---------- Profil ---------- */
function profileForm(first) {
  const p = S.profile || { weight: '', height: '', age: '', sex: 'm', activity: 1.65, surplus: 250 }, st = S.settings;
  const opt = (v, cur, l) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`;
  openModal(`${first ? '<h1>Willkommen 👋</h1><p class="muted">Kurz dein Profil, damit Kalorien- & Proteinziel stimmen. Alles bleibt auf deinem Handy.</p>' : '<h1>Profil & Ziele</h1>'}
    <div class="grid2" style="margin:0"><div><label>Gewicht (kg)</label><input id="pW" type="number" inputmode="decimal" step="0.1" value="${p.weight}"></div>
    <div><label>Größe (cm)</label><input id="pH" type="number" inputmode="numeric" value="${p.height}"></div>
    <div><label>Alter</label><input id="pA" type="number" inputmode="numeric" value="${p.age}"></div>
    <div><label>Geschlecht</label><select id="pS">${opt('m', p.sex, 'männlich')}${opt('w', p.sex, 'weiblich')}</select></div></div>
    <label>Aktivität</label><select id="pAct">${opt(1.45, p.activity, 'Wenig Bewegung + Training')}${opt(1.65, p.activity, 'Tägliches Training (empfohlen)')}${opt(1.8, p.activity, 'Training + körperliche Arbeit')}</select>
    <label>Ziel</label><select id="pSur">${opt(250, p.surplus, 'Lean Bulk: athletisch aufbauen (+250 kcal)')}${opt(0, p.surplus, 'Gewicht halten')}${opt(-400, p.surplus, 'Definieren / Fett verlieren (−400 kcal)')}</select>
    <div class="grid2" style="margin:0"><div><label>Wasserziel (ml)</label><input id="pWat" type="number" inputmode="numeric" step="250" value="${st.waterGoal}"></div>
    <div><label>Schlafziel (h)</label><input id="pSl" type="number" inputmode="decimal" step="0.5" value="${st.sleepGoal}"></div></div>
    <button class="btn full" data-act="saveProfile">Speichern</button>${first ? '<button class="btn sec full" data-act="closeModal">Später</button>' : '<button class="btn sec full" data-act="closeModal">Abbrechen</button>'}`);
}

/* =========================================================
   Aktionen
   ========================================================= */
function act(fn) { const before = computeXP().xp; fn(); save(); const after = computeXP().xp; if (after > before) toast(`+${after - before} XP`); }

const actions = {
  go(el) {
    const g = el.dataset.go; if (!g) return;
    if (g.startsWith('w-')) { $('#' + g)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    tab = g; render(); scrollTo(0, 0);
  },
  toggleTask(el) { act(() => { const D = dayW(); D.tasks[el.dataset.id] = !D.tasks[el.dataset.id]; }); render(); },
  hideInstall() { S.hideInstall = true; save(); render(); },
  skinFull() { S.settings.skinFull = true; save(); render(); },
  water(el) { act(() => { const D = dayW(); D.water = Math.max(0, D.water + +el.dataset.v); }); render(); },
  sleep(el) { act(() => { const D = dayW(); D.sleep = clamp((D.sleep ?? 7) + (D.sleep == null ? 0 : +el.dataset.v), 0, 14); }); render(); },
  posture(el) { act(() => { const D = dayW(); D.posture[+el.dataset.i] = !D.posture[+el.dataset.i]; }); render(); },
  trainDay(el) { trainWd = +el.dataset.wd; render(); },
  finishWo() { act(() => { const D = dayW(); D.wo.done = !D.wo.done; }); render(); },
  rest(el) { startRest(+el.dataset.v); },
  skillUp(el) { act(() => { const s = SKILLS.find(x => x.id === el.dataset.id); S.skills[s.id] = Math.min(s.steps.length, (S.skills[s.id] || 0) + 1); }); render(); },
  skillDown(el) { act(() => { S.skills[el.dataset.id] = Math.max(0, (S.skills[el.dataset.id] || 0) - 1); }); render(); },
  addFood() {
    const n = $('#fName').value.trim(), kcal = Math.round(num($('#fKcal').value)), p = Math.round(num($('#fProt').value));
    if (!n || !kcal) { toast('Name + kcal eingeben'); return; }
    act(() => dayW().foods.push({ n, kcal, p })); render();
  },
  quickFood(el) { const f = recents[+el.dataset.i]; if (!f) return; act(() => dayW().foods.push({ n: f.n, kcal: f.kcal, p: f.p })); render(); },
  delFood(el) { act(() => dayW().foods.splice(+el.dataset.i, 1)); render(); },
  addWeight() {
    const kg = num($('#wKg').value); if (!(kg > 20 && kg < 300)) { toast('Gewicht eingeben'); return; }
    const k = today(); S.weights = S.weights.filter(x => x.d !== k); S.weights.push({ d: k, kg }); S.weights.sort((a, b) => a.d < b.d ? -1 : 1);
    if (S.profile) S.profile.weight = kg;
    act(() => { }); toast('⚖️ Gespeichert'); render();
  },
  skin(el) { act(() => { const D = dayW(), w = el.dataset.w, i = +el.dataset.i; D.skin[w][i] = !D.skin[w][i]; }); render(); },
  ptype(el) { photoType = el.dataset.v; cmpA = cmpB = null; render(); },
  camera() { openCamera(); },
  camFlip() { camFacing = camFacing === 'user' ? 'environment' : 'user'; startCam(); },
  camGhost() { $('#ghost')?.classList.toggle('off'); },
  camShot() {
    const v = $('#camv'); if (!camStream || !v.videoWidth) { toast('Kamera nicht bereit'); return; }
    savePhoto(drawCover(v, v.videoWidth, v.videoHeight, camFacing === 'user'));
  },
  async viewPhoto(el) {
    const p = (await DB.all()).find(x => x.id === el.dataset.id); if (!p) return;
    openModal(`<img src="${p.data}" alt="" style="width:100%;border-radius:14px"><p class="muted">${fmtDate(p.d)} · ${p.type === 'face' ? 'Gesicht' : 'Körper'}</p>
      <button class="btn danger full" data-act="delPhoto" data-id="${p.id}">Foto löschen</button><button class="btn sec full" data-act="closeModal">Schließen</button>`);
  },
  async delPhoto(el) {
    if (!confirm('Foto wirklich löschen?')) return;
    const all = await DB.all(), p = all.find(x => x.id === el.dataset.id);
    await DB.del(el.dataset.id);
    if (p && !all.some(x => x.id !== p.id && x.d === p.d) && S.days[p.d]) { S.days[p.d].tasks.photo = false; save(); }
    closeModal(); render();
  },
  profile() { profileForm(false); },
  saveProfile() {
    const w = num($('#pW').value), h = num($('#pH').value), a = num($('#pA').value);
    if (!(w > 30 && h > 120 && a > 10)) { toast('Bitte Gewicht, Größe & Alter eingeben'); return; }
    act(() => {
      S.profile = { weight: w, height: h, age: a, sex: $('#pS').value, activity: num($('#pAct').value), surplus: num($('#pSur').value) };
      S.settings.waterGoal = Math.max(500, num($('#pWat').value) || 3000);
      S.settings.sleepGoal = clamp(num($('#pSl').value) || 8, 4, 12);
      if (!S.weights.length) S.weights.push({ d: today(), kg: w });
    });
    closeModal(); render();
  },
  async export(el) {
    const data = { app: 'lookmaxxing', exported: new Date().toISOString(), state: S, photos: el.dataset.photos ? await DB.all() : [] };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' }), name = `lookmaxxing-backup-${today()}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  reset() {
    if (!confirm('Wirklich ALLES löschen (Fortschritt, Rang, Fotos)? Das kann nicht rückgängig gemacht werden.')) return;
    localStorage.removeItem(STORE); indexedDB.deleteDatabase('lm_photos'); location.reload();
  },
  closeModal() { closeModal(); },
};

document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { tab = t.dataset.tab; if (tab === 'training') trainWd = null; render(); scrollTo(0, 0); return; }
  const a = e.target.closest('[data-act]');
  if (a && actions[a.dataset.act]) actions[a.dataset.act](a, e);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.ex) {
    const D = dayW(), id = el.dataset.ex, i = +el.dataset.set;
    D.wo[id] = D.wo[id] || []; D.wo[id][i] = D.wo[id][i] || { r: '', w: '' };
    D.wo[id][i][el.dataset.f] = el.value === '' ? '' : num(el.value);
    save(); checkPR(id, D.wo[id][i]);
  } else if (el.dataset.cmp) {
    if (el.dataset.cmp === 'a') cmpA = el.value; else cmpB = el.value; loadPhotos();
  } else if (el.id === 'camFile' && el.files[0]) {
    const img = new Image(), url = URL.createObjectURL(el.files[0]);
    img.onload = () => { savePhoto(drawCover(img, img.naturalWidth, img.naturalHeight, false)); URL.revokeObjectURL(url); };
    img.src = url;
  } else if (el.id === 'importFile' && el.files[0]) {
    try {
      const data = JSON.parse(await el.files[0].text());
      if (data.app !== 'lookmaxxing' || !data.state) throw 0;
      if (!confirm('Backup laden? Dein aktueller Stand wird ersetzt.')) return;
      S = { ...DEF(), ...data.state }; ensureStart(); save();
      for (const p of data.photos || []) await DB.put(p);
      toast('✅ Backup geladen'); render();
    } catch (err) { toast('Ungültige Backup-Datei'); }
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'cmpRange') {
    const v = +e.target.value;
    $('#cmpTop').style.clipPath = `inset(0 ${100 - v}% 0 0)`; $('#cmpLine').style.left = v + '%';
  }
});

/* ---------- Start ---------- */
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); trainWd = null; render(); } });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
S.lastRank = Math.max(S.lastRank, 0);
render();
if (!S.profile) profileForm(true);
