# GRIDFALL — Story Bible

> *One year ago the lights went out across the whole continent, and the city that kept them on burned to the ground. Everyone is sure who did it. Everyone is wrong, and everyone is a little bit right.*

This is the canonical reference for Gridfall's world, cast and campaigns. Game data lives in code:
factions in [src/game/data/factions.ts](../src/game/data/factions.ts), commanders in
[src/game/data/commanders.ts](../src/game/data/commanders.ts), the supporting cast in
[src/campaign/characters.ts](../src/campaign/characters.ts), and campaigns and missions in
[src/campaign/campaigns.ts](../src/campaign/campaigns.ts). If this document and the code disagree on a
mechanical fact, the code wins. If they disagree on story, update both.

---

## 1. The pitch

Gridfall is a modern tactics war across a continent that used to share one power grid. Four campaigns,
four points of view, four different wars that are secretly one war:

| Campaign | POV | Theatre | Season | What you learn |
| --- | --- | --- | --- | --- |
| **Iron Spring** | Maj. Rhea Calloway (Vardan) | The Hollin Valley and the Isenmark snowfields | Spring A41 | Vardan was preparing for war *before* the Gridfall, and Isenmark was warned it was coming. |
| **Rootbound** | Warden Juno Thale (Verdance) | The Verdant forests and the edge of the Blackout Zone | Summer A41 | The Lattice was rotting for a decade. The people who maintained it begged for help and were ignored. |
| **Salt and Signal** | Commodore Teo Vasco (Corsa) | The Inner Sea | Autumn A41 | The Gridfall began as a *deliberate* cut of one nation's power. It went wrong because the grid was overloaded for profit. |
| **Clear Sight** | Director Lio Sarn (Halcyon) | Halcyon, the Kestrel passes, the drowned harbour | All of A41 | A machine gave the order. A man could have stopped it in ninety seconds and didn't. An old soldier knew and said nothing. |
| **Relight** (finale) | Everyone | The ruins of Meridian | Winter A41 | What you do once everyone knows everything. |

Each campaign stands alone and finishes its own story. Played together, each one reframes the others: the
villain of one campaign is the tired, frightened protagonist of another, and the same battles turn up from
the other side of the line.

**Tone.** Punchy, warm, funny people in a war that is genuinely about something. Advance-Wars-bright on the
surface, with real grief underneath. Nobody is a cartoon villain. Everybody made a choice that made sense in
the moment, and the sum of those choices killed a city.

---

## 2. The world

### 2.1 Geography: the Meridian

The continent is called **the Meridian**, after the city at its heart. Eight nations ring the **Inner Sea**:

```
                 ISENMARK (fjords, tundra)          KESTREL CANTONS
                   Vaerholt · Skarnholm               (high mountains)
                        \   Hollin Valley              Seldt
          VARDAN ────────┼─────────────────────────────┐
     (river valleys,     |                             |
      steel, rail)       |     · MERIDIAN (ruins) ·     |   HALCYON
       Kessgate          |  the Blackout Zone ring      |  (tech city-state
                         |                             |   on the eastern
     VERDANCE ───────────┤       THE INNER SEA         |   peninsula)
   (forest, farmland)    |   Corsa islands: Port Lisle,|
     Greywater           |   Tessaly Strait, Lantern   |
     Elmsreach           |   Rock                      |
                         |                             |
              SAHRIM (desert, solar fields, trade ports) ┘
                 Qasira · the Glass Flats
```

- **Meridian** was a neutral free city on the western shore of the Inner Sea, where the Sable river
  meets it and the Vardan, Verdance and Sahrim borders touch. It housed the **Lattice Core**. It is
  now a ruin of slag and glass at the centre of the **Blackout Zone**, a ring roughly sixty kilometres
  across where the Core's discharge burned out every line, relay and machine. Nothing electrical works
  there without being carried in, and the ground still hums at night.
- **The Hollin Valley** is the river border between Vardan and Isenmark: farmland, bridge towns, and
  Gallow Ridge.
- **The Tessaly Strait** is the main Corsan shipping lane between the northern and southern halves of the
  Inner Sea.

### 2.2 History

| Year | Event |
| --- | --- |
| before A0 | **The Iron Century.** Ninety years of on-and-off war between the eight nations. Everyone has a grandparent's story. |
| **A0** | **The Meridian Accord** is signed. Meridian becomes a neutral city. Eight nations promise no more wars, and nobody believes it. |
| A3–A12 | **The Lattice** is built. Halcyon's engineers propose one continental grid of power and data, with every nation's supply routed through a single Core at Meridian. The real idea: *if everyone's lights run through one place, nobody can afford a war.* Interdependence as a peace treaty. Lattice Relay towers go up on every ridge. |
| **A12** | **The Severance Annex.** A sealed military annex to the Accord, signed by only three parties: Isenmark (drafted by a young colonel and treaty aide named Oskar Vehl), the Halcyon Directorate, and the Kestrel Cantonal Bank as guarantor. If any nation mobilises for war, the Core may **sever** it from the grid: a targeted blackout as the ultimate sanction. The other five nations never knew. |
| A28 | Halcyon commissions **AUGUR**, a predictive model that watches every rail timetable, steel order, payroll and contract on the Lattice and forecasts war. Its lead engineer is 25-year-old **Lio Sarn**. Under pressure from the Directorate, AUGUR is given authority to *trigger* a Severance automatically when its forecast crosses a threshold, with a **ninety-second human veto** on the Core floor. That veto was Sarn's compromise. |
| A30–A40 | **The quiet rot.** Core maintenance is refinanced again and again by the Cantonal Bank into deferred debt. Sahrim's Consortium sells more and more solar power into a grid rated for less. Lattice line-workers file **1,100 fault reports** about corroded isolation breakers at the Core. They go into a queue at Halcyon's Office of Systems, and nobody reads them. |
| A37 | Vardan's Defence Minister **Aldric Penhallow** starts **Project Anvil**: a secret armoured build-up hidden in civilian steel contracts, independent generators for Vardani cities, and long-term artillery contracts with Kestrel. He calls it insurance: he has heard rumours of an Annex, and Vardan is a hostage to a grid run by foreigners. |
| **A40, Midsummer** | **The Jubilee.** The fortieth anniversary of the Accord. All eight heads of state gather in Meridian. Every relay on the continent is lit for the celebration. |
| **Jubilee Night** | **The Gridfall.** (See §5 for the full minute-by-minute truth.) The Lattice collapses across the continent in four minutes. The Core discharges and Meridian burns. Seven of eight delegations die. The Isenmark delegation had left thirty-eight minutes earlier. |
| A40 autumn | **The Long Dark.** A winter without the grid. Three Vardani cities, Brask, Lunn and Ferrow, lose heat, water and hospitals; tens of thousands die. Sahrim's desalination plants stop and its cities begin to go thirsty. Halcyon keeps its own reactors running and its lights on, which nobody forgets. Verdance, which never fully trusted the Lattice, limps along on its own small grids. Survivors stumble out of the Zone. |
| A40, late autumn | Penhallow, now Chancellor because his Chancellor died at Meridian, points at Isenmark's early exit and **declares war**. The **Gridfall War** begins. Sahrim, starving, eyes Verdant grain. Halcyon blockades the Inner Sea "for safety". Kestrel rents artillery to whoever pays. |
| **A41 spring** | The game begins. |

### 2.3 How the war looks in A41

- **Vardan vs Isenmark** on the Hollin front: the conventional war, tanks against fortresses.
- **Sahrim in Verdance**: an "economic expedition" to seize granaries, because Sahrim's cities are dying of thirst.
- **Halcyon's blockade** of the Inner Sea, choking Corsa's fishing and smuggling and Sahrim's grain imports.
- **The Ashfall Collective** in the Zone and on its edges, raiding everyone's supply lines, called bandits by every capital.
- **Kestrel** officially neutral, with its artillery on every front under contract.

---

## 3. The eight factions

| Faction | Colour | Kit | They want | They hide |
| --- | --- | --- | --- | --- |
| **Republic of Vardan** | Crimson | Boxy riveted armour, cog-star | Justice for Brask, Lunn and Ferrow; Isenmark to pay | Project Anvil: Vardan was arming before the Gridfall, and AUGUR saw it |
| **Isenmark Compact** | Cobalt & white | Sleek hulls, winter splinter camo, crystal | To survive the war without the Annex coming out | The Annex, and the warning their delegation received |
| **Verdant Commonwealth** | Emerald | Leafy camo, netting, oak | To be left alone, and to feed people without being conquered | Not much; their sin is self-righteousness about having been right |
| **Sahrim Concession** | Gold & sand | Ornate hulls, gold trim, sun | Water, grain, solvency | The Jubilee surge contract: Sahrim overloaded the Core to sell power |
| **Corsa Tidewater League** | Teal | Nautical, rope, anchor | Open seas, fair prices, their own business | Every smuggled crate, and Teo's knowledge of the drowned harbour |
| **Halcyon Directorate** | Violet & silver | Angular panels, glowing circuit lines, eye | Order, continuity, and AUGUR's survival | AUGUR gave the order. The Office of Systems ignored the fault reports. |
| **Ashfall Collective** | Charcoal & ember | Welded scrap, patchwork, broken ring | To never be switched off again | Kindling: Kastrin's plan to relight the Core and hold the switch himself |
| **Kestrel Cantons** | Orange & white | Alpine, chevrons, kestrel | Contracts honoured, debts repaid | The Bank financed the rot, held an Annex key, and is now steering the war |

---

## 4. The cast

### 4.1 Commanders (playable)

**Maj. Rhea Calloway — Vardan, 31.** *"Engines hot. We move together or not at all."*
A newly promoted battalion commander of the 3rd Vardani Armoured. Earnest, brave and decent, by the book
until the book stops making sense. Her younger brother **Tomas**, a junior Lattice technician, was at the Core
on Jubilee Night and is presumed dead. She believes Isenmark killed him. Her arc: from avenger to witness. She
learns her own battalion was built as part of Project Anvil, refuses an order to shell civilians, becomes a
traitor to her government and the conscience of the coalition. Auburn hair, her mother's freckles, a tanker's
headset, the cog-star on her collar.

**Marshal Oskar Vehl — Isenmark, 61.** *"Patience wins winters. Hold."*
The last living author of the Severance Annex. At 33 he believed a knife at every nation's throat would keep
the peace, and for forty years it did. On Jubilee Night he received the Severance alert, believed it would be a
clean, surgical cut of Vardan, and quietly walked his delegation out without warning anyone. He has carried
that silence for a year. Stern, honourable, exhausted, unexpectedly gentle with young officers. His arc: from
keeper of the secret to the man who confesses it on open radio, and the line that holds in the last battle.

**Warden Juniper "Juno" Thale — Verdance, 27.** *"You want my forest? Come and get lost in it."*
A park ranger who became a resistance leader by being the only person who knew the woods and wasn't afraid.
Cheerful, stubborn, allergic to chain of command, brilliant in the trees. Verdance's assemblies drive her mad.
She takes in the Ashfall refugees nobody else wants, comes to love Kastrin's people, and has to fight Kastrin
himself when his plan turns dark. Freckles, a boonie hat with a feather, sleeves always rolled.

**Seraphine Okal — Sahrim, 44.** *"Everyone has a price. Yours just went up."*
Chair of the Sahrim Consortium. Elegant, witty, a negotiator who treats every battle as a deal she intends to
close. She signed the Jubilee surge contract that pushed the Core past its limit, and didn't know about the
Annex. Her invasion of Verdance is a famine measure dressed up as business. Her arc: realising the bottom line
was people all along, and paying reparations out of her own houses. Gold-threaded jacket, sunglasses she
removes only when she's serious.

**Commodore Teodor "Teo" Vasco — Corsa, 52.** *"Wind's with us, lads. It always is, if you ask nicely."*
Smuggler turned admiral of the Tidewater League. Booming laugh, superstitious, adores his crews and his
daughter **Mari**. His "lucky coin from the bottom of the Inner Sea" is in fact a Meridian Core access token he
fished out of the drowned harbour months ago, and he has been afraid to ask what it opens. His arc: from a man
who keeps out of other people's business to the one who decides the truth belongs to everyone.

**Director Lio Sarn — Halcyon, 38.** *"I have modelled this. You lose in nine moves."*
AUGUR's architect and Halcyon's Director of Systems. Soft-spoken, unsettlingly calm, sees war as an
optimisation problem. He was on the Core floor on Jubilee Night when AUGUR opened its ninety-second veto
window. Beside him, junior technician **Tomas Calloway** begged him to stop it. Sarn trusted the model and did
nothing. He has spent a year erasing the evidence and not sleeping. His arc: confession, and finally unmaking
the thing he built. Silver-rimmed glasses, a Directorate collar, hands that never stop moving.

**Ivo Kastrin, "the Lamplighter" — Ashfall, 46.** *"You turned out our lights. We learned to see in the dark."*
A Lattice line-worker who walked out of the burning Zone carrying three children by the light of his work lamp.
One of them is **Nell**. Charismatic, warm, furious and funny, he built the Ashfall Collective out of refugees,
deserters and line crews. He knows the Core was rotting, because he filed fault reports about it. His arc is the
saddest in the game: he starts by saying "never again" and ends up planning **Kindling**, relighting the Core
under Ashfall control so the Collective holds the switch over everyone else. Nell brings him back.

**Col. Petra Hask — Kestrel, 49.** *"Coordinates confirmed. Invoice to follow."*
Commander of Kestrel Contract Artillery. Laconic, precise, honest to the point of rudeness. She keeps a ledger
of every shell she has fired and every life it cost. That ledger proves Vardan contracted her guns two years
before the Gridfall. Her arc: discovering that her own Cantonal Bank has been steering every contract in the
war, and choosing her conscience over her contract for the first time in thirty years.

### 4.2 Supporting cast

| Id | Name | Faction | Role |
| --- | --- | --- | --- |
| `brannock` | **Sgt. Dov Brannock** | Vardan | Calloway's tank sergeant and the heart of the 3rd Armoured. Grizzled, funny, unflappable. Calls the heavy tank "the Duchess". |
| `penhallow` | **Chancellor Aldric Penhallow** | Vardan | Architect of Project Anvil, Chancellor since the Gridfall. Frightened, persuasive, and certain Isenmark murdered his predecessor. The closest thing to an antagonist, and he is still not wrong about the Annex. |
| `maske` | **Col. Gerrit Maske** | Vardan | Commander of the Iron Guard, Penhallow's loyalist security corps. Professional, cold, believes in the Republic more than in people. |
| `static` → `tomas` | **"Static" / Tomas Calloway** | Ashfall (born Vardani) | The anonymous voice of **Lamplight Radio**, broadcasting pieces of the truth from the Zone. Actually Rhea's brother, who survived the Core vault and has spent a year trying to prove what he saw. Gentle, haunted, sardonic on air. |
| `aasen` | **Capt. Liv Aasen** | Isenmark | Vehl's adjutant and protégée, the Isenmark field officer Calloway fights in Iron Spring. Sharp, proud, honourable. A mirror for Rhea. |
| `hollander` | **Speaker Margit Hollander** | Isenmark | Head of the Isenmark Council. Knows about the Annex and orders it buried at any cost. Not cruel, just certain that the truth would end Isenmark. |
| `fenwick` | **Ranger Bram Fenwick** | Verdance | Thale's best friend and second. Big, gentle, worried about everything, carves birds out of spent cartridges. |
| `sallow` | **Wing Cmdr. Idris Sallow** | Sahrim | Okal's ace and air commander. Flirtatious, honourable, sick of bombing farmers. |
| `torre` | **Master Bazen Torre** | Sahrim | Head of a rival Consortium house. Sees the famine as an opportunity to annex Verdant farmland for good. When Okal is away, he makes his move. |
| `mari` | **Capt. Marisol "Mari" Vasco** | Corsa | Teo's daughter, 22, gunboat captain. Reckless, brilliant, funnier than her father, and she knows it. |
| `varen` | **Chair-Director Ottilie Varen** | Halcyon | Head of the Directorate. Believes, with evidence, that AUGUR prevented three wars before it caused one. Will do anything to keep AUGUR alive and Halcyon un-lynched. |
| `arden` | **Cmdr. Kit Arden** | Halcyon | Sarn's drone wing lead and right hand. Blunt, sardonic, teal-dyed undercut, loyal to Sarn until she realises what loyalty has cost. |
| `nell` | **Nell Kastrin** | Ashfall | 15. One of the three children Kastrin carried out of the fire, now a runner and scout. Fearless, mouthy, the only person Kastrin listens to. |
| `vossberg` | **Syndic Aurel Vossberg** | Kestrel | Head of the Cantonal Bank, 71. Financed the rot, held the third Annex key, never voted. Now quietly running a plan to end the war on terms that keep the Bank solvent. |
| `quill` | **"Quill"** | none (secretly Kestrel) | A smiling broker who turns up in every campaign selling exactly the piece of information that side needs next. Revealed in the finale as **Ines Vossberg**, the Syndic's grand-niece, feeding the truth to every faction one piece at a time so that no one can claim to be innocent and the war has to end at a table. |

---

## 5. The truth: Jubilee Night, minute by minute

No faction knows all of this until the finale. Each campaign uncovers one layer.

| Time | What happened | Who knows | Revealed in |
| --- | --- | --- | --- |
| 21:30 | The Jubilee illumination begins. Every relay on the continent is lit. Sahrim sells surge power into the grid under a premium contract Okal signed; the Core runs at **112%** of rated load. | Okal, the Bank | *Salt and Signal* |
| years before | The Core's isolation breakers are corroded. **1,100 fault reports** from line crews (Kastrin among them) sit unread at Halcyon's Office of Systems. Maintenance has been refinanced by the Bank for a decade. | Kastrin, line crews; Halcyon and the Bank chose not to know | *Rootbound* |
| A37–A40 | Project Anvil: Vardan secretly mobilises: armour, generators, Kestrel artillery contracts (Hask's battery). AUGUR reads every one of those contracts. | Penhallow, and Hask without realising it | *Iron Spring* |
| **22:14** | AUGUR's forecast of a Vardani war crosses **0.94**. The Severance Protocol arms against Vardan. A sealed alert goes to the three Annex keyholders: Vehl (in the Jubilee hall), Varen (in Halcyon) and Vossberg (in Seldt). They have thirty-eight minutes to object. | Vehl, Varen, Vossberg | *Iron Spring* (that Isenmark was warned), *Salt and Signal* (the alert itself) |
| 22:16 | Vehl reads the alert. He believes the cut will be surgical, a warning shot at Vardan. He walks the Isenmark delegation out "on security grounds" and tells no one, because breaking the Annex's secrecy would expose it. | Vehl, and Aasen, who doesn't know why | *Clear Sight* |
| 22:20 | Varen logs Halcyon's "no objection". Vossberg logs nothing: the Bank never votes. | Varen, Vossberg | *Clear Sight*, *Relight* |
| **22:52** | AUGUR opens the **ninety-second veto window** on the Core floor console. On shift: Lio Sarn and junior technician Tomas Calloway. Tomas sees the target is Vardan, his sister's country, and begs Sarn to veto. Sarn hesitates. The model is ninety-four percent sure, and he built it to be right. The window closes. | Sarn, Tomas | *Clear Sight* |
| **22:54** | The Severance executes. The corroded breakers can't isolate Vardan cleanly at 112% load. The shed load reflects into the Core. In four minutes the whole Lattice trips, continent-wide. The Core's capacitor banks discharge into Meridian. | the Core Log records everything | *Salt and Signal* (the order), *Clear Sight* (the veto) |
| 22:58 | Meridian burns. Seven delegations die. Sarn is pulled out of the vault by Halcyon security drones. Tomas is in the vault's second chamber when it collapses, and Sarn believes him dead. Tomas crawls out hours later into the dark, where Kastrin finds him. | — | — |
| after | The **Core Log**, the Core's black box, is aboard a data barge that sinks in Meridian's harbour. Halcyon has been searching for it for a year. Teo Vasco's "lucky coin" is a Core access token he fished from the same harbour. | Sarn, Varen; Vasco without knowing it | *Salt and Signal* |

**The point.** Nobody pulled a lever to murder a city. A nation armed because it was afraid of a knife it had
heard rumours of. A machine built to stop wars did exactly what it was told. A tired man trusted the machine for
ninety seconds. An old soldier saved his own people and stayed silent. A businesswoman sold power the grid
couldn't carry, a bank turned maintenance into debt, and an office ignored eleven hundred warnings. Every
faction holds one thread of the rope.

---

## 6. How the campaigns connect

### 6.1 Crossover scenes (the same events, from the other side)

| Event | Side A | Side B |
| --- | --- | --- |
| **The Kettle Convoy**: Ashfall raiders hit a Vardani fuel convoy at the Zone's edge. | *Iron Spring* 4: Calloway defends it, sees starving raiders, and lets the last trucks go to a girl in goggles. | *Rootbound* 3: Thale and Kastrin raid it to power a refugee hospital. The girl is Nell. The Vardani major lets the trucks go. |
| **The Granaries**: Sahrim invades Verdance. | *Rootbound* 1–2: Thale fights "greedy invaders". | *Salt and Signal* 2: Okal explains to Vasco that her cities are drinking seawater. |
| **The Tessaly blockade** | *Salt and Signal* 1: Vasco breaks Kit Arden's picket. | *Clear Sight* 3: Sarn commands the blockade's second line and quietly lets a famine convoy through. |
| **The Cinder Flats archive** | *Rootbound* 5: Thale saves the fault reports from Halcyon's burn team. | *Clear Sight* 4: Sarn leads that burn team, and burns only half. |
| **The Drowned Harbour** | *Salt and Signal* 5: Vasco salvages the Core Log; Mari is captured covering the retreat. | *Clear Sight* 5: Sarn arrives a day late and takes Mari prisoner. |
| **The Marshal's lodge** | *Iron Spring* 5: Calloway's push into Isenmark snowfields. | *Clear Sight* 2: Vehl and Sarn's secret meeting is nearly overrun by the same push. |
| **Lamplight Radio** | Every campaign: Static's broadcasts. | *Iron Spring* 6: Rhea recognises the voice. *Rootbound* 3: you meet him. *Salt and Signal* 3: you smuggle him. *Clear Sight* 1–7: Sarn knows exactly who he is. |
| **Quill** | Sells Hask's ledger to Aasen (*Iron Spring*), fuel to Kastrin (*Rootbound*), the patrol schedule to Vasco (*Salt and Signal*), Static's location to Varen (*Clear Sight*). | Unmasked in *Relight* 3. |

### 6.2 Reading order

Any order works. The intended order is the order listed: soldier, guerrilla, sailor, engineer, which goes
from the most certain point of view to the most guilty. Playing *Clear Sight* first makes the other three into
dramatic irony; playing it last makes it a confession.

---

## 7. Campaign 1: IRON SPRING (Vardan: Maj. Rhea Calloway)

*Spring A41. The 3rd Vardani Armoured goes north to make Isenmark pay for the Gridfall, and finds out its war
started before the lights went out.* Deuteragonist: **Col. Petra Hask** and her Kestrel guns. Antagonists:
**Capt. Liv Aasen**, then **Marshal Vehl**, then **Penhallow's Iron Guard**.

1. **Thaw** *(playable)*. Tarrow, Hollin Valley, temperate, small. Tutorial: move, attack, capture a factory
   by force, build. An Isenmark patrol under Aasen has dug into a farm co-op. *Beat:* Rhea's first command,
   Brannock's coaching. She names the first tank after Tomas. Lamplight Radio crackles for the first time.
2. **The Guns of Kestrel** *(playable)*. Gallow Ridge. Hask's battery arrives: indirect fire, spotters, and
   Lattice Relays. Capture the relay on the ridge. *Beat:* Hask's contract clauses ("no Tuesdays without a
   surcharge"); "my battery has been under contract to the Republic longer than you'd think." The dead relay
   blinks red once.
3. **Hollin Bridge** *(playable)*. Bridge town, fog of war, two crossings, reinforcements on both sides. Capture
   the garrison HQ. *Beat:* Penhallow on the radio ("collaborators, mostly"); Rhea protects the civilians; Aasen,
   beaten, admits Isenmark was *ordered* to leave Meridian. Static: "Ask yourselves who warns a guest to leave
   before the fire starts."
4. **Kettle Convoy**. The western edge of the Blackout Zone. Survive eight turns escorting a fuel convoy through
   Ashfall raiders; the ash fogs everything. *Beat:* the raiders are thin and young; Rhea lets the last trucks go
   to a girl in goggles. Brannock: "Didn't see a thing, ma'am."
5. **White Line**. Isenmark snowfields. Capture three cities before the thaw ends (turn limit). Vehl takes the
   field himself with Winter Line. *Beat:* Hask, checking her ledger, finds Vardan's contract for 3rd Armoured
   artillery support dated **two years before** the Gridfall. "Major, your war started before your war."
6. **Anvil Nine**. A sealed mountain depot full of pre-Gridfall armour. Penhallow sends Maske's Iron Guard to
   destroy it; Aasen wants it captured as proof. Three-way battle: capture the depot before Maske blows it.
   *Beat:* Static broadcasts the Anvil contracts live, and Rhea recognises her brother's voice. She sits down in
   the snow.
7. **Skarnholm**. Penhallow orders the shelling of an Isenmark port full of refugees. Hask refuses ("Not in the
   contract"). Rhea refuses. Maske moves to do it himself. Defend Skarnholm alongside Aasen (allied AI) until
   Vehl's relief column arrives. *Beat:* Vehl and Calloway meet face to face. He doesn't tell her the truth, but
   he tells her it isn't what she thinks.
8. **Iron Spring**. Declared traitors, the 3rd Armoured breaks out east through Corran Gap toward the Zone,
   pursued by the Iron Guard. Hask's contract has ended; she comes anyway, "on credit". *Beat:* at the edge of
   the Zone the radio clears. "Rhea? ...Rhea, it's me."

**Reveal delivered:** Project Anvil (Vardan armed first), and Isenmark was warned. Rhea leaves believing
Isenmark knew and Vardan provoked it, which is true but not the whole truth.

---

## 8. Campaign 2: ROOTBOUND (Verdance: Warden Juno Thale)

*Summer A41. Thale defends the last green place on the continent from hungry invaders, takes in the Ashfall
refugees nobody else will, and learns what the Lattice's line-workers tried to tell everyone.* Deuteragonist:
**Ivo Kastrin**. Antagonists: **Sahrim** (Sallow, Okal, then Torre), **Halcyon's burn teams**, and finally
**Kastrin** himself.

1. **Smoke on the Canopy** *(playable)*. Elmsreach granary town, dense forest, fog. Hold the town for eight
   turns against Sallow's gunships. Forest concealment and AA. Ashfall volunteers arrive on turn 5. *Beat:*
   Kastrin's first radio contact ("Everyone says a lot of things"); Sallow's parting line: "Nobody in Qasira can
   afford water."
2. **The Granary War**. Retake the southern granary towns. Okal comes in person, and a mid-battle parley
   trigger plays: "My cities are drinking seawater, Warden." *Beat:* Thale lets one grain column go south. The
   Assembly is furious, and Fenwick is proud of her.
3. **The Other Side of the Convoy**. Raid a Vardani fuel convoy at the Zone's edge to power Ashgate's hospital.
   Capture the depot. *Beat:* the Vardani major (Calloway) lets the last trucks go. Thale meets Kastrin's radio
   man, Static, gentle and evasive, with a Vardani accent.
4. **Ashgate**. Defend the refugee town from Halcyon drone raids (Kit Arden). Halcyon isn't attacking refugees,
   it's hunting something. *Beat:* Nell, fifteen and fearless, attaches herself to Thale.
5. **Eleven Hundred Reports**. The Cinder Flats Lattice maintenance depot. Recover the fault-report archive
   before Halcyon's burn team (secretly led by Sarn) destroys it. Capture the archive buildings in a turn
   limit. *Beat:* **the Core was rotting.** Kastrin reads his own handwriting off a report from A36: "Isolation
   breakers at Core B corroded. Will fail under load. Please." He weeps, then he gets angry, and stays angry.
6. **The Assembly**. While Okal is away at sea (*Salt and Signal*), her rival Bazen Torre launches an all-out
   offensive to seize Verdant farmland for good. Defend the Assembly at Greywater: the biggest defensive battle
   in the game. *Beat:* the Assembly finally votes, unanimously, to shelter the Ashfall.
7. **Kindling**. Nell tells Thale the truth: Kastrin has stolen a Halcyon capacitor and is hauling it into the
   Zone to relight the Core under the Collective. "Nobody will ever switch us off again, because we'll hold the
   switch." Thale tries to stop the convoy and fights the Ashfall she sheltered. *Beat:* she can't stop all of
   it. Kastrin: "You kept your own lights, Warden. Let us keep ours."
8. **Every Root a Rampart**. Torre's last push and the Ashfall's departure at the same time. Hold the border,
   then follow Kastrin east. *Beat:* Thale sends Fenwick home to the Assembly, takes Nell, and walks into the dark.

**Reveal delivered:** the Gridfall wasn't sabotage. It was rot that everyone with money or power chose to ignore.
The Ashfall aren't bandits, and Sahrim's invaders are starving.

---

## 9. Campaign 3: SALT AND SIGNAL (Corsa: Commodore Teo Vasco)

*Autumn A41. Teo Vasco runs Halcyon's blockade for a woman he doesn't trust and fishes the truth out of a
drowned city.* Deuteragonist: **Seraphine Okal**. Antagonists: **Kit Arden's picket**, **Varen's fleet**, and
the Directorate.

1. **Blockade Runners** *(playable)*. The Tessaly Strait, tropical islands, reefs. Break Kit Arden's picket by
   capturing its port. Submarines, reefs, a neutral port and relay mid-map. *Beat:* Quill sells Teo the patrol
   schedule; Okal's letter arrives with a golden seal. "Is the shark paying?"
2. **The Chair's Offer**. Escort Sahrim water tankers (survive, keep the convoy's port) into Qasira under
   Halcyon fire. *Beat:* Okal shows Teo the dry fountains of Qasira, and the famine stops being a rumour.
3. **Lantern Rock**. A smugglers' reef. Pick up a passenger hunted by Halcyon drones, Static, who says he knows
   where the Core Log sank. Capture the lighthouse relay before the drones do. *Beat:* Static sees Teo's lucky
   coin and goes very pale: it's a Core access token.
4. **Storm Season**. A fleet battle in a storm (reduced vision, heavy reefs) against Halcyon's main fleet. Sallow's
   air wing arrives on Okal's orders. *Beat:* Mari and Sallow, competitively heroic, become insufferable friends.
5. **The Drowned Harbour**. Meridian's sunken harbour, inside the Zone's edge. Salvage the Core Log from the
   data barge (capture objective) while Halcyon closes in. Teo's coin opens the barge's vault. *Beat:* Mari
   covers the retreat and is captured.
6. **Mari**. Raid Halcyon's offshore platform at Kessel Shoal to get Mari back. *Beat:* Mari has spent her
   captivity telling her guards (and Director Sarn) exactly what she thinks of them.
7. **The Reading**. Static decodes the Log's first layers aboard Teo's flagship: a **deliberate Severance order
   targeting Vardan**; an alert sent **thirty-eight minutes early** to three recipients; and the Jubilee surge
   contract signed **"S. Okal"**. Okal confesses. Halcyon attacks to seize the Log. Defend Port Lisle. *Beat:*
   Teo and Seraphine's furious, honest, eventually tender argument on the burning dock.
8. **Open Water**. Broadcast what they have from the League's highest relay. But the Log's last layer (who, or
   what, authorised the order, and whether anyone could have stopped it) needs a Halcyon key. *Beat:* Teo sends
   one message east: "Director Sarn. Come and talk, or we tell it our way."

**Reveal delivered:** the Gridfall began as a deliberate cut of one nation, and it became a catastrophe because
the grid was overloaded for profit. Someone was warned.

---

## 10. Campaign 4: CLEAR SIGHT (Halcyon: Director Lio Sarn)

*A41, start to end, running underneath the other three. Lio Sarn has spent a year making sure no one learns what
happened in the Core on Jubilee Night. He was there. He is running out of places to hide it.* Deuteragonist:
**Marshal Oskar Vehl**. Antagonists: everyone else, then **Varen**, then the truth.

1. **Clean Room** *(playable)*. The Zone's eastern edge, ash biome, a crater of mountains. Recover a downed
   AUGUR relay node from Ashfall scavengers, led by Kastrin himself. Capture the node. *Beat:* Kastrin and Sarn
   on the radio ("We wrote your name on every fault report"). The node's cracked screen: `SEVERANCE PROTOCOL:
   ARMED. TARGET: VDN. VETO WINDOW: 90 SEC.` Sarn has it wiped. "Clean as always."
2. **The Marshal**. A Kestrel mountain lodge. Vehl and Sarn meet in secret: the Annex must stay buried. The
   Vardani push (*Iron Spring* 5) nearly overruns the lodge; escape through the pass. *Beat:* two men who know,
   drinking in silence. Vehl: "I thought it would be a warning shot." Sarn: "So did the model."
3. **Picket Line**. Command the blockade's second line in the Tessaly Strait. AUGUR forecasts four thousand
   famine deaths in Qasira if the line holds. Objective: hold the strait; optional: let the marked tanker
   through. *Beat:* Sarn lets it through and logs it as a sensor fault, his first lie in the other direction.
4. **Cinder Flats**. Varen orders the Lattice maintenance archive burned. Sarn leads the burn team and fights
   Verdant rangers (*Rootbound* 5). *Beat:* he finds his own office's stamp on the unread reports, "RECEIVED.
   DEFERRED.", and burns only half.
5. **A Day Late**. The drowned harbour, one day after Vasco. Fight the Corsan rearguard; capture Mari Vasco.
   *Beat:* Mari, in the brig, to Sarn: "My father says you have sad eyes for a man who kidnaps people."
6. **Hask's Contract**. The Bank reassigns Hask's contract to Halcyon. Sarn and Hask defend the eastern border
   from Maske's Iron Guard, who want AUGUR's data to justify Anvil. *Beat:* Hask works out who has been steering
   her contracts and starts asking the Bank questions.
7. **Testimony**. Static's broadcasts reach Halcyon. Varen orders Sarn detained. Sarn breaks out of his own city
   with Kit Arden and Mari, fighting Directorate Security's automated defences. *Beat:* Vehl, by radio: "I am
   done holding this line, Lio. Will you stand next to me when I say it?"
8. **Ninety Seconds**. At the Zone's edge Sarn meets Static, and finally says the name. "Tomas." The Iron Guard
   and Directorate forces converge on the meeting. Survive. *Beat:* "I had ninety seconds, Tomas. I counted
   every one of them, and I did nothing."

**Reveal delivered:** AUGUR gave the order. Sarn could have vetoed it. Vehl knew and stayed silent. The Annex
existed, and Halcyon ignored the warnings that would have made the cut survivable.

---

## 11. Finale: RELIGHT (all commanders)

*Winter A41. Unlocked after all four campaigns. Everyone is marching on the ruins of Meridian: to seize the Core,
to bury it, or to bring the light back for everyone.* Each mission has a different POV; most use allied AI
seats (teams).

1. **Convergence** *(Calloway)*. Rhea and Tomas reunite in the Zone, with Thale's rangers as allies, under
   pursuit by Maske's Iron Guard. *Beat:* the first thing Rhea says to her brother is "You idiot," and then
   she can't speak.
2. **The Ninety Seconds** *(Sarn)*. Sarn and Vehl broadcast their full confession from the Zone's last working
   relay mast through Lamplight Radio, while the Directorate and the Iron Guard try to knock it down. Survive
   the broadcast. *Beat:* every faction's capital hears it at once. Penhallow switches off his radio. Aasen does not.
3. **Neutral Ground** *(Hask)*. Hask and Okal take the fight to Seldt and the Bank's mountain vault. Quill
   unmasks as **Ines Vossberg**: the Bank has been feeding everyone the truth a piece at a time to force a
   negotiated peace that keeps the debts alive. *Beat:* Hask tears up her contract. Okal buys the Bank's paper
   and forgives the debts of the three dead cities.
4. **The Kindled Core** *(Thale & Vasco)*. Kastrin's Ashfall have the Halcyon capacitor in the Core ruin and
   are relighting it. Stop them without slaughtering the people you sheltered. Corsa holds the river mouth while
   Verdance pushes through the slag. *Beat:* Nell walks out onto the battlefield between the lines, and Kastrin
   stands his people down.
5. **Custodian** *(Vasco & Okal)*. Varen, desperate, puts AUGUR in custodial mode over the Core. AUGUR concludes
   that the only stable outcome is that no one controls the Core, and its drone swarms attack everyone on the
   Inner Sea. Hold the sea lanes so the coalition can land. *Beat:* Varen, watching her machine turn on her
   fleet, finally switches off her own console.
6. **Relight** *(everyone)*. The final battle in the ruins of Meridian. The whole coalition, Vardan's mutineers,
   Isenmark, Verdance, Sahrim, Corsa, Kestrel, the Ashfall and Sarn's defectors, against AUGUR's autonomous
   forces and Maske's last holdouts. *Beat:* Vehl holds the vault door ("The line holds") and does not walk out.
   Sarn and Tomas don't relight the Core. They **shatter** it into a mesh: every city its own small grid, every
   grid able to share, and no single switch anywhere. "No more single points of failure. Not in grids. Not in
   people."

### Epilogues

- **Calloway** testifies before the Vardani Parliament; Penhallow is arrested by his own government. She refuses
  a general's star and takes a job rebuilding Brask.
- **Vehl** is buried in Hollin, on the Vardani side of the river, at his request.
- **Thale** is elected to the Assembly against her will and hates every minute of it.
- **Okal** liquidates two of her houses to pay for Qasira's new desalination grid. Torre is not invited to the
  meeting.
- **Vasco** gives Mari the fleet and keeps the coin.
- **Sarn** deletes AUGUR, all of it, and teaches grid maintenance at the Ashgate trade school. He sleeps.
- **Kastrin** speaks for the Zone at the new Accord. Nell, sitting behind him, keeps a hand on his sleeve.
- **Hask** closes her ledger. On the last page: *Contract complete. No invoice.*

---

## 12. Future commanders (second commander per faction)

`FactionDef.commanders` is a list. These supporting characters are designed to become commanders later, which
also solves the planned missions where a faction fights its own countrymen (Iron Guard vs mutineers, Directorate
vs defectors):

| Faction | Commander | Passive idea | Power idea |
| --- | --- | --- | --- |
| Vardan | Col. Gerrit Maske (Iron Guard) | Infantry +10% defence on properties | *Martial Law*: enemy units adjacent to your units -1 movement |
| Vardan | Sgt. Dov Brannock | Damaged vehicles repair 1 HP a turn | *The Duchess Rides*: heavy tanks +2 movement, +30% attack |
| Isenmark | Capt. Liv Aasen | Units on owned properties +20% attack | *Counterstroke*: all units may counterattack first |
| Verdance | Ranger Bram Fenwick | Units in forest repair 1 HP a turn | *Seedfall*: plains near your units become forest until next turn |
| Sahrim | Wing Cmdr. Idris Sallow | Air units +1 movement | *Sortie*: air units that already acted may move again |
| Corsa | Capt. Mari Vasco | Gunboats +20% attack | *Full Sail*: all naval units +3 movement |
| Halcyon | Cmdr. Kit Arden | Gunships +1 vision, +10% attack | *Swarm*: deploy two free 3-HP gunships at an airbase |
| Ashfall | Static (Tomas Calloway) | Enemy units in fog -10% attack | *Broadcast*: reveal the map and the enemy's power meter |
| Kestrel | "Quill" (Ines Vossberg) | Capturing buildings pays funds | *Leverage*: steal 25% of the enemy's funds |
| (special) | AUGUR | Predictive: sees enemy movement range | *Custodial Mode*: used only by the finale's enemy seat |

---

## 13. Implementation notes

- **Playable now:** *Iron Spring* 1–3, *Rootbound* 1, *Salt and Signal* 1, *Clear Sight* 1. Everything else is
  listed as `plannedMissions` in `src/campaign/campaigns.ts`, so the menu can show the arc.
- **Lieutenants lead seats.** Several enemy seats are led by supporting characters (Liv Aasen, Idris Sallow, Kit
  Arden) using their faction's commander kit; `MissionSeat.name` carries the lieutenant's name for the HUD.
- **Static and Tomas** are two character entries for the same person, so the dialogue box doesn't spoil the
  reveal. Use `static` until a mission reveals him, then `tomas`. Quill gets the same treatment in *Relight* 3
  (add an `ines` entry then).
- Maps live in `src/levels/campaign/`, one JSON per mission, in the `LevelDef` format.
