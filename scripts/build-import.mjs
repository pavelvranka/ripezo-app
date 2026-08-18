// Vygeneruje importní zálohu RIPEZO z dat převzatých z Google Sheetu „Cvičení".
// Spuštění: node scripts/build-import.mjs  -> vytvoří ripezo-import.json
import { serializeBackup } from '../public/js/logic.js';
import { writeFileSync } from 'node:fs';

const now = new Date().toISOString();

// Zkratky typů měření
const W = 'weight_reps'; // váha + opakování
const R = 'reps'; // jen opakování
const T = 'time'; // čas

// Pomocník na vytvoření cviku.
const ex = (id, name, type, { note = null, video = null, alts = [], timeUnit = null } = {}) => ({
  id,
  name,
  measurementType: type,
  timeUnit: type === T ? timeUnit || 's' : null,
  note,
  videoUrl: video,
  alternativeExerciseIds: alts,
  createdAt: now,
});

const exercises = [
  // ---- Den 1: Tlaky ----
  ex(1, 'Chest Press (stroj)', W, {
    note: 'Stroj: Sedací tlak. Nastavení: Sedadlo tak, aby madla byla v úrovni bradavek. Opěradlo blíže, aby šly lopatky zatlačit dozadu. Provedení: Nohy pevně na zemi, lopatky stažené, tlačit dopředu do téměř propnutí. Nezvedat ramena. Pomalu zpět.',
    video: 'https://youtu.be/zgP-UCKGe24',
    alts: [2],
  }),
  ex(2, 'Kliky', R, {
    note: 'Tělo v jedné linii, lokty ~45°, prsa těsně nad zemí, neprohýbat bedra, kontrolovaný návrat.',
    video: 'https://www.youtube.com/watch?v=_l3ySVKYVJ8',
  }),
  ex(3, 'Cable Fly', W, {
    note: 'Stroj: Dvě stojaté kladky. Nastavení: Madla v úrovni ramen. Provedení: Jeden krok dopředu, lehký předklon, lokty mírně pokrčené. Spojovat ruce před tělem, pak pomalu zpět až ucítíš protažení prsou.',
    video: 'https://www.youtube.com/watch?v=eozdVDA78K0',
    alts: [4, 2],
  }),
  ex(4, 'Butterfly (peck deck)', W, {
    note: 'Stroj na stahování rukou před tělem (peck deck). Lokty ve výšce ramen, madla stahuj obloukem před hrudník, pomalu zpět. Nezvedat ramena. Alternativa ke Cable Fly.',
  }),
  ex(5, 'Shoulder Press (stroj)', W, {
    note: 'Stroj: Tlak na ramena. Nastavení: Sedadlo tak, aby madla byla na úrovni uší. Provedení: Záda přitisknutá, lopatky dole, tlak nahoru, neprohýbat se. Pomalu zpět.',
    video: 'https://youtube.com/shorts/e1scliIVDQo',
    alts: [6],
  }),
  ex(6, 'Pike kliky', R, {
    note: 'Kliky ve „stříšce" (boky nahoře, hlava míří k zemi mezi ruce). Zaměřeno na ramena. Lokty kontrolovaně. Domácí náhrada za tlak na ramena vlastní vahou.',
  }),
  ex(7, 'Triceps Rope Extension', W, {
    note: 'Stroj: Horní kladka + lano. Nastavení: Kladka nahoře. Provedení: Stoj, lokty u těla, táhnout dolů, dole lano rozevřít. Návrat jen po 90°.',
    video: 'https://www.youtube.com/watch?v=vB5OHsJ3EME',
    alts: [8, 9],
  }),
  ex(8, 'Assisted Dips', R, {
    note: 'Stroj: Dipy s protiváhou. Nastavení: Zvol střední pomoc. Provedení: Kolena na podložce, ruce na madlech. Spouštět trup mezi ruce, dokud ramena nejsou níž než lokty. Nahoru kontrolovaně.',
    video: 'https://youtu.be/kbmVlw-i0Vs',
  }),
  ex(9, 'Diamantové kliky', R, {
    note: 'Dlaně blízko u sebe (diamant), lokty u těla, tělo rovné. Kontrolovaný pohyb. Domácí náhrada na triceps.',
    video: 'https://www.youtube.com/watch?v=J0DnG1_S92I',
  }),
  ex(10, 'Woodchopper (kladka)', W, {
    note: 'Stroj: Horní kladka + jedno madlo. Nastavení: Madlo nad hlavou. Provedení: Stát bokem ke kladce, obě ruce na madle. Tah diagonálně shora dolů přes tělo. Boky stabilní, rotuje trup.',
    video: 'https://www.youtube.com/watch?v=11gY9z3sL3M',
    alts: [11],
  }),
  ex(11, 'Russian twist', R, {
    note: 'Sed, mírný záklon, nohy nad zemí (nebo paty na zemi). Rotace trupu ze strany na stranu, ruce vedou pohyb, zpevněný střed. Domácí náhrada za rotace.',
  }),
  ex(12, 'Plank', T, {
    note: 'Předloktí pod rameny, tělo rovná linie, břicho a hýždě aktivní, nepropadat se.',
    video: 'https://www.youtube.com/watch?v=pSHjTRCQxIw',
    timeUnit: 's',
  }),

  // ---- Den 2: Záda / tahy ----
  ex(13, 'Lat Pulldown', W, {
    note: 'Stroj: Horní kladka. Nastavení: Opěrky stehen pevně na nohou. Provedení: Široký úchop, stáhnout tyč k horní části hrudníku. Lopatky dolů/dozadu. Nenechat těžkou váhu tahat tělo nahoru.',
    video: 'https://www.youtube.com/watch?v=AOpi-p0cJkc',
    alts: [14],
  }),
  ex(14, 'Australské shyby (pod stolem)', R, {
    note: 'Lehni si pod pevný stůl nebo nízkou tyč, chytni hranu nadhmatem, tělo rovné jako prkno, přitahuj hrudník k hraně a pomalu zpět. Domácí náhrada na záda vlastní vahou.',
  }),
  ex(15, 'Seated Row', W, {
    note: 'Stroj: Veslovací rám nebo kladka. Nastavení: Dosah na madla s rovnými zády. Provedení: Táhnout k bokům, lopatky stahovat dozadu, trup nezhýbat. Pomalu zpět.',
    video: 'https://www.youtube.com/watch?v=GZbfZ033f74',
    alts: [14],
  }),
  ex(16, 'Face Pull', W, {
    note: 'Stroj: Horní kladka + lano. Nastavení: Lano ve výšce nad hlavou. Provedení: Tah k obličeji, lokty vysoko, palce míří „za uši". Ramena držet dole.',
    video: 'https://www.youtube.com/watch?v=rep-qVOkqgk',
    alts: [17],
  }),
  ex(17, 'Y-T-W na břiše', R, {
    note: 'Leh na břiše, čelo dolů. Zvedej natažené ruce nad zem postupně do tvaru Y, T a W, palce nahoru, lopatky stahuj. Zadní ramena a mezilopatkové svaly. Domácí náhrada za Face Pull.',
  }),
  ex(18, 'Rear-Delt Cable Fly', W, {
    note: 'Stroj: Dvě kladky. Nastavení: Madla v úrovni ramen. Provedení: Pravá ruka bere levou kladku a naopak. Rozpažovat dozadu, hrudník lehce vpřed, lokty mírně pokrčené.',
    video: 'https://www.youtube.com/watch?v=pYcpY20QaE8',
    alts: [19, 17],
  }),
  ex(19, 'Reverse butterfly', W, {
    note: 'Opačná verze peck decku – rozpažování dozadu na zadní ramena. Lokty ve výšce ramen, kontrolovaně, bez švihu.',
  }),
  ex(20, 'Cable Biceps Curl', W, {
    note: 'Stroj: Spodní kladka. Nastavení: Tyč na spodní pozici. Provedení: Stát rovně, lokty u těla, zvedat tyč k ramenům. Nepoužívat švih. Pomalu zpět.',
    video: 'https://www.youtube.com/watch?v=av7-8igSXTs',
    alts: [21],
  }),
  ex(21, 'Biceps s činkou', W, {
    note: 'Zdvih s jednoručkami – lokty u těla, bez švihu, kontrolovaně nahoru i dolů. (Náhrada za kladku, pokud máš činky.)',
  }),
  ex(22, 'Back Extension', W, {
    note: 'Stroj: Hyperextenze. Nastavení: Polstrování na horních stehnech, aby se trup volně skláněl. Provedení: Trup zvednout jen do roviny s nohama. Neprohýbat se v bedrech.',
    video: 'https://www.youtube.com/watch?v=ph3pddpKzzw',
    alts: [23],
  }),
  ex(23, 'Superman', R, {
    note: 'Leh na břiše, současně zvedej natažené ruce, hrudník a nohy, chvíli výdrž, pomalu zpět. Spodní záda a hýždě. Domácí náhrada za hyperextenzi.',
  }),
  ex(24, 'Dead Bug', R, {
    note: 'Leh na zádech, ruce nahoru, kolena 90°. Střídavě natahovat opačnou ruku a nohu těsně nad zem. Bedra přitlačená do podložky.',
    video: 'https://www.youtube.com/watch?v=2Z2gY-24ycQ',
  }),

  // ---- Den 3: Nohy ----
  ex(25, 'Leg Press', W, {
    note: 'Stroj: Leg press. Nastavení: Sedadlo blíž, aby kolena při dolní pozici nebyla pod 90°. Provedení: Chodidla na šířku ramen, tlačit nahoru bez zamčení kolen. Dolů pomalu.',
    video: 'https://www.youtube.com/watch?v=s9-zeVqL6vE',
    alts: [26],
  }),
  ex(26, 'Dřepy s vlastní vahou', R, {
    note: 'Dřep na šířku ramen, kolena ve směru špiček, dolů zhruba do pravého úhlu, paty na zemi, vzpřímený trup. Domácí náhrada za leg press.',
  }),
  ex(27, 'Hamstring Curl', W, {
    note: 'Stroj: Sedací nebo ležící zakopávání. Nastavení: Polstrování těsně nad kotníky, osa stroje zarovnaná s koleny. Provedení: Zakopnout plynule nahoru, pomalu zpět.',
    video: 'https://www.youtube.com/watch?v=1Tq3QdYUuHs',
    alts: [28],
  }),
  ex(28, 'Glute bridge (mostík)', R, {
    note: 'Leh na zádech, chodidla u hýždí. Zvednout boky nahoru, stáhnout hýždě, chvíli výdrž, pomalu dolů. Zadní strana stehen a hýždě. Domácí náhrada za zakopávání.',
  }),
  ex(29, 'Bulgarian Split Squat', W, {
    note: 'Přední noha ~0,5 m od lavičky, zadní noha nártem na lavičce. Jít dolů kolenem zadní nohy, tělo rovně, aktivní přední noha. (Váhu nech prázdnou, pokud jdeš jen s vlastní vahou.)',
    video: 'https://www.youtube.com/watch?v=2C-uNgKwPLE',
  }),
  ex(30, 'Cable Glute Kickback', W, {
    note: 'Stroj: Spodní kladka + kotníkový popruh. Nastavení: Kladka na nejnižší pozici. Provedení: Zanožuješ dozadu a mírně nahoru, boky rovně, pomalu zpět.',
    video: 'https://www.youtube.com/watch?v=i-Qja94_MhU',
    alts: [31],
  }),
  ex(31, 'Zanožování v kleku', R, {
    note: 'Vzpor klečmo, záda rovná. Zanožuj jednu nohu vzad a nahoru (koleno pokrčené), stahuj hýždě, střídej strany. Domácí náhrada za kickback.',
  }),
  ex(32, 'Cable Core Rotation', W, {
    note: 'Stroj: Kladka v úrovni hrudníku. Provedení: Stoj pevně, ruce natažené, rotace trupu proti odporu. Boky zůstávají čelem vpřed.',
    video: 'https://www.youtube.com/watch?v=i-Qja94_MhU',
    alts: [11],
  }),
  ex(33, 'Hanging Knee Raises', R, {
    note: 'Vis na hrazdě nebo loketní opěrce. Zvedat kolena nahoru, nehoupat se, neprohýbat bedra.',
    video: 'https://www.youtube.com/watch?v=l4xvI5I6AsE',
    alts: [34],
  }),
  ex(34, 'Zvedání nohou v lehu', R, {
    note: 'Leh na zádech, ruce podél těla nebo pod hýžděmi. Zvedej natažené nohy nahoru a pomalu dolů, bedra u země. Domácí náhrada za spodní břicho.',
  }),
  ex(35, 'Side Plank', T, {
    note: 'Opora na předloktí, boky zvednuté, tělo v jedné linii. Střídej strany.',
    video: 'https://www.youtube.com/watch?v=K2VljzCC16g',
    timeUnit: 's',
  }),
];

const sequences = [
  { id: 1, name: 'Den 1 – Tlaky', exerciseIds: [1, 3, 5, 7, 10, 12], sortOrder: 1, createdAt: now },
  { id: 2, name: 'Den 2 – Záda / tahy', exerciseIds: [13, 15, 16, 18, 20, 22, 24], sortOrder: 2, createdAt: now },
  { id: 3, name: 'Den 3 – Nohy', exerciseIds: [25, 27, 29, 30, 32, 9, 33, 35], sortOrder: 3, createdAt: now },
];

const backup = serializeBackup(
  { exercises, sequences, sessions: [], sessionLogs: [], settings: [] },
  now
);

writeFileSync(new URL('../ripezo-import.json', import.meta.url), JSON.stringify(backup, null, 2), 'utf8');

// Malá kontrola: ověříme, že každý odkaz na alternativu existuje.
const ids = new Set(exercises.map((e) => e.id));
const badAlts = exercises.flatMap((e) => (e.alternativeExerciseIds || []).filter((a) => !ids.has(a)).map((a) => `${e.name} -> ${a}`));
const badSeq = sequences.flatMap((s) => s.exerciseIds.filter((a) => !ids.has(a)).map((a) => `${s.name} -> ${a}`));

console.log(`Cviků: ${exercises.length}, sekvencí: ${sequences.length}`);
console.log('Chybné odkazy na alternativy:', badAlts.length ? badAlts : 'žádné');
console.log('Chybné odkazy v sekvencích:', badSeq.length ? badSeq : 'žádné');
