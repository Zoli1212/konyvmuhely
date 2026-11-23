/**
 * Everything that is neither practice nor science.
 *
 * The shop grew out of handbooks and long volumes on practice, so a
 * role-playing rulebook had nowhere to sit: it is not a manual to work from
 * and not a subject to study. Hence a shelf of its own rather than a series
 * name stretched until it no longer means anything.
 */
import path from "node:path";

import type { CatalogueEntry } from "./catalogue.mts";

const DIR = "c:\\Users\\mzolt\\Desktop\\ClaudProjects\\nagy_konyvek";
const f = (name: string) => path.join(DIR, name);

const AUTHOR = "Molnár Zoltán";

export const OTHER_BOOKS: CatalogueEntry[] = [
  {
    slug: "morvant",
    // The builder's own output, so rebuilding the book is all it takes for
    // the next publish to carry the change.
    file: f("boszorkanyletra_rpg/Morvant.pdf"),
    downloadName: "Morvant.pdf",
    pages: 465,
    priceHuf: 7990,
    author: AUTHOR,
    series: "Egyéb irodalom",
    category: "OTHER",
    featured: true,
    accent: "copper",
    mark: "knot",

    titleHu: "Morvant",
    titleEn: "Morvant",
    subtitleHu: "Szerepjáték-alapkönyv Nyírhonhoz, ahol a halál állami monopólium",
    subtitleEn: "A role-playing rulebook for Nyírhon, where death is a state monopoly",
    coverTitle: "Morvant",
    coverSubtitle: "Szerepjáték-alapkönyv",

    blurbHu:
      "Kilencven éve nem haltak meg rendesen a halottak Nyírhonban — mert a halál rendes elvégzése állami monopólium, díjszabással. Morvant egy halott isten testén áll: a Hallgató megőriz minden szót, amit fölötte kimondanak, és ezért van hatalma a névnek. Két tízoldalú kocka, életpontok nélkül; a vért fal, nem haladék, és a sebek hetekig a lapon maradnak. A mágia nem akaratból megy, hanem beszerzésből. A hatalom ára a kilenc csomó: mindegyik ad egy képességet és egy maradandó árat, a kilencediknél a karakter legenda lesz. Nyolcvannégy fejezet, 465 oldal. Alapkönyv, nem kalandmodul.",
    blurbEn:
      "For ninety years the dead have not died properly in Nyirhon — because doing death properly is a state monopoly, with a price list. Morvant stands on the body of a dead god: the Listener keeps every word spoken above it, which is why a name has power. Two ten-sided dice, no hit points; armour is a wall rather than a reprieve, and wounds stay on the sheet for weeks. Magic runs on procurement, not willpower. Power is paid for in nine knots: each grants a lasting ability and a lasting price, and at the ninth the character becomes a legend. Eighty-four chapters, 465 pages. A core rulebook, not an adventure module.",

    descriptionHu: `Kilencven éve nem haltak meg rendesen a halottak Nyírhonban. Nem azért, mert elszabadult valami, hanem mert **a király halálát sosem hirdették ki** — a halál rendes elvégzése pedig ebben az országban **állami monopólium, díjszabással.** Két tallér egy csendítés. Egy földes napszáma három garas. Tizennégy napszám azért, hogy az apád ne maradjon a házban. Aki nem tudja kifizetni, annak a halottja marad, és aki marad, az nem áll meg ott, ahol van: két év, és már csak a szokását teszi, éjjel hordja a homokot egy beomlott sírra; nyolc év, és elfelejtette a nevét, és azóta keresi, ott, ahol neveket mondanak ki; harminc, és behúzódik egy házba, aminek a lakói reggelre fáznak, és a tűz nem fog. **Kilenc fok van**, és a Harangos Rend harangja a negyedik fölött nem fog. Oda már a bába megy, meg az, akit a bába hív.

Morvant **egy halott isten testén áll.** A Hallgató nem metafora: egy eltemetett lény, amely megőriz minden szót, amit fölötte kimondanak. Ezért van hatalma a névnek, ezért fog a harang, és ezért nem mennek el a halottak — nem kijutnak a világból, hanem beleesnek egy emlékezetbe, és félúton megállnak. Kilenc kőtorok vezet le hozzá, és hatot kétezer éve betömtek olvadt bronzzal meg kilencezer holttesttel; **abból a bronzból öntik máig a harangokat**, és ebből áll az ország egész politikája. Három hold járja az eget, más ütemben, és a hold állása megváltoztatja a dobásaidat. Tizenkét nép él itt: **kőszájúak**, akik törvényt beszélnek a sziklába, **ivorok**, akiknek nincs hangjuk és írással beszélnek, **lombvérűek**, akik alvás közben gyökeret vetnek, **váltottak**, akiknek a tükörképe késik egy pillanatot. Kilenc társadalmi rend szabja meg, mit tehetsz törvényesen, és **a boszorkányság az egyetlen létra, ami nem a rendtáblán megy.**

A szabályok **két tízoldalú kockán** állnak, és **nincs bennük életpont.** A vért nem haladék, hanem fal: egy jó találat páncél nélkül kiveszi az embert, egy láncinges ellen pedig a puszta szerencse nem elég, és a sebek hetekig a karakterlapon vannak, ezért Morvantban **senki nem akar harcolni.** A mágia nem akaratból megy, hanem **beszerzésből** — anyag, hely, óra, szó. A boszorkány nem azért erős, mert sokat tud, hanem mert meg tudja szerezni a felakasztott ember kötélszálát, és ebből lesz a kaland.

És mindezt **egy zsinór tartja össze, kilenc csomóval.** Csomót akkor kötsz, amikor elhasználtad magadat, és minden csomó ad egy maradandó képességet meg egy maradandó árat — közben pedig kevesebbet bírsz el, tehát hamarabb kötsz újat. A harmadik fölött már nem egészen vagy ember, a hetedik fölött a törvény szerint sem vagy jogképes, a kilencediknél pedig a karakter kilép a játékból, és legenda lesz belőle. Morvantban **a hatalom megszerzése és az emberségből való kimászás ugyanaz a mozdulat.** A kampány végén nem azt kérdezik, hogy győztél-e, hanem azt, hogy **mennyi csomóval.**

Nyolcvannégy fejezet, négyszázhatvanöt oldal. Teljes szabályrendszer, karakteralkotás életúttal, tizenkét faj, tizennyolc kaszt, nyolc mágiahagyomány kétszáznál több kidolgozott munkával, harc, boszorkányper, bestiárium a halottak kilenc fokával, hétezer éves előtörténet, egy részletesen megírt kezdő vármegye, kilenc kampánykeret és egy teljes első kaland. **Alapkönyv, nem kalandmodul.**`,
    descriptionEn: `For ninety years the dead have not died properly in Nyirhon. Not because something got loose, but because **the king's death was never proclaimed** — and in this country doing death properly is **a state monopoly, with a price list.** Two thalers for a tolling. A day's wage for a tenant farmer is three groats. Fourteen days' wages so that your father does not stay in the house. Whoever cannot pay keeps their dead, and whoever stays does not stay as they are: two years, and it only performs its habit, carrying sand by night to a collapsed grave; eight years, and it has forgotten its name, and has been looking for it ever since, wherever names are spoken aloud; thirty, and it moves into a house whose occupants wake cold, and the fire will not take. **There are nine degrees**, and above the fourth the bell of the Order of Bells no longer binds. At that point the midwife goes, and whoever the midwife calls.

Morvant **stands on the body of a dead god.** The Listener is not a metaphor: a buried being that keeps every word spoken above it. That is why a name has power, why a bell binds, and why the dead do not leave — they do not get out of the world but fall into a memory and stop halfway. Nine stone throats lead down to it, and six were stopped two thousand years ago with molten bronze and nine thousand corpses; **the bells are still cast from that bronze**, and the country's entire politics rests on it. Three moons cross the sky at different rates, and the position of the moons changes your rolls. Twelve peoples live here: **stonemouths**, who speak law into rock, **ivors**, who have no voice and converse in writing, **leafblooded**, who put down roots while asleep, **the changed**, whose reflection lags by a moment. Nine social orders set what you may lawfully do, and **witchcraft is the only ladder that does not run on the table of orders.**

The rules run on **two ten-sided dice**, and there are **no hit points.** Armour is not a reprieve but a wall: one good hit takes a man out of the fight if he is unarmoured, while against mail plain luck is not enough, and wounds stay on the character sheet for weeks — which is why in Morvant **nobody wants to fight.** Magic runs not on willpower but on **procurement** — material, place, hour, word. A witch is strong not because she knows a great deal but because she can get hold of a thread from a hanged man's rope, and that is where the adventure comes from.

And all of it is held together by **a cord with nine knots.** You tie a knot when you have used yourself up, and every knot grants a lasting ability and a lasting price — while you can carry less, so you tie the next one sooner. Above the third you are no longer quite human, above the seventh you are not legally a person either, and at the ninth the character leaves play and becomes a legend. In Morvant **gaining power and climbing out of humanity are the same motion.** At the end of a campaign the question is not whether you won, but **with how many knots.**

Eighty-four chapters, four hundred and sixty-five pages. A complete rules system, character creation with a life path, twelve peoples, eighteen classes, eight magical traditions with more than two hundred worked procedures, combat, witch trials, a bestiary with the nine degrees of the dead, seven thousand years of prior history, a fully written starting county, nine campaign frames and a complete first adventure. **A core rulebook, not an adventure module.**`,
  },
];
