# Decisions

What was measured, what was kept, and what was thrown away. Several plausible
ideas here made the sorter worse, and they are recorded so nobody rebuilds them
on intuition.

Every entry carries a slug heading, so a commit message, an issue reply or a
code comment can point at one decision rather than at the whole file:
`docs/decisions.md#alias-joins-for-constraints`. The slugs are stable. If an
entry is reworded, keep its slug; if it is superseded, leave it where
it is and add the new decision, because a link that quietly changes meaning is
worse than one that breaks.

## How quality is measured

Agreement with submitted working orders, pair by pair. Every pair of mods
counts once, so it is Kendall's tau rescaled to 0 to 1. A random shuffle scores
about 50 percent. Perfect agreement is not the goal: a working order is one valid arrangement among several, and any submitter's
exact sequence contains plenty of arbitrary choices.

Two scripts report it, and the difference matters.

| Script | What it measures | Use it for |
|---|---|---|
| `verify-order.mjs` | Agreement against the orders the masterlist was built from | Comparing two candidate rule sets |
| `verify-holdout.mjs` | Rebuilds the masterlist per order with that order excluded | The number to quote publicly |

The in-sample figure runs about four points high because the masterlist has
already read the answer. **Quote the held-out number.**

Current: **68.4 percent held out**, against a 50.8 percent random baseline,
over 123 distinct working orders.

Two caveats on the held-out figure itself. The group sequence is fixed across
folds rather than re-learned per fold, so it is very slightly optimistic. And
the summary is a mean over orders, not over mods, so a 41-mod order counts as
much as a 999-mod one; on the same data, weighting by mods barely moves the
figure, and the 76 orders above 200 mods average 68.4 on their own. Read
the per-order table before treating a change in the summary as real.

### A table of outcome rates is not evidence about placement

Held-out agreement is the arbiter for any change to where mods go. It is slow,
so the temptation is to reach instead for a table: group mods by how their
category was decided, count how often each group appears in orders somebody
reported broken, and read the difference as the weaker sources causing breakage.
That reasoning does not hold here, and the table looks convincing, so the
reason is recorded.

The evidence source is partly decided by which orders a mod appears in. Section
evidence comes from a mod sitting under a divider label, broken orders carry
dividers less often than working ones, 47 percent against 61, so a mod appearing
mostly in broken orders is less likely to earn section evidence and falls
through to a weaker source. The arrow runs both ways and the table cannot say
which way it runs. Controlling for install count does not rescue it, because
install count is not the confounded variable.

This was not hypothetical. A rule was proposed on that table, to make a
mod inherit its group from a name-prefix sibling with stronger evidence. Sized
before it was built, it moved 121 mods, and reading the moves showed most were
wrong: it filed `Karlach's Long Hair` under Companions because it shares a
prefix with Karlach companion mods. The idea died on inspection, having cost
nothing, and would have cost a great deal more had the table been believed.

Two rules follow. Size a rule before building it, by listing what it would
actually change and reading a sample. And where a correlation is the argument,
ask what else could produce it before treating the number as a finding.

## Adopted

### generated-category-sequence

**The category sequence, generated rather than transcribed.** The order categories
load in is derived by counting every pair of mods in every working order and
searching for the sequence that contradicts the least evidence, weighting each
contradicted pair by how lopsided it is and how many observations sit behind it.
The result is written into scripts/mine-corpus.mjs by the learner, not copied in
by hand.

It had been copied by hand, under a comment asking somebody to remember to
refresh it, and while the corpus grew from nine orders to fifty-nine it drifted
until it contradicted 54 of its own 281 pairwise comparisons. Two ranking rules
were tried and rejected on the way. Averaging win rates compared each category
against a different set of opponents, so the averages were not on one scale.
Copeland counted only who beats whom, which made a pair resting on 118,127
observations weigh the same as one resting on 52, and shipped Character
Customization ahead of Classes against a corpus that disagrees 87.7 percent of
the time. Scoring the order instead of the category removed the indirection:
54 contradicted pairs became 16, and the weighted total fell from 275,026 to
18,272.

Held-out agreement did not move, which is expected. Those categories were in the
wrong sequence consistently, and a pairwise agreement metric scores consistency.
What changed is that the exported order now matches what working orders do.

The learner still does not write the sequence automatically on every rebuild.
Adopting a new order changes every sort, so it stays a decision somebody makes
and measures. What it does now is record how well the shipped order fits, so
drift is visible rather than silent.

### astra-dividers-as-skeleton

**Astra's dividers as the ordering skeleton.** Their sequence decides which
section a mod lands in; the learned order decides within a section. Costs about
three points against ordering purely by the learned sequence, and returns a
structure players already recognise and exports whose headings read in order.
A deliberate trade, taken knowingly.

### catalogue-requirements

**Requirements promoted from the catalogues.** 206 load-after edges from Nexus
and mod.io requirement tables, where both ends resolve to a mod we know; the
count drifts a little as the catalogues grow. Gated
hard: exact name matches only, optional-sounding entries dropped, cycle-forming
edges discarded, and the corpus overrules a catalogue that contradicts it.
Measured effect on agreement is nil, because working orders already respect
these edges 92 percent of the time. Kept because it is the strongest evidence
type available and it powers the user-facing explanations.

### corpus-arbitration

**Corpus arbitration.** Where a catalogue claims A requires B but working orders
consistently load them the other way, the players win. Dropped nine bad edges
and lifted compliance among the rest from 84.9 to 92.3 percent.

### patchers-load-last

**Patchers load last.** Compatibility Framework sat in Resources, rank 7 of 30,
because our groups could not distinguish a library from a patcher. Astra places
it at 105 and the corpus puts it at the very end of the order holding it. Both
agreed against us.

### listing-name-aliases

**Every name a listing has been seen under.** Authors rename listings, and
installed paks keep the name they shipped under, so a rename silently breaks
the exact-name match against the catalogues. The crawlers now record old names
and old slugs as aliases when a change comes through, and the category map
also indexes mod.io's nameId slug, which usually still carries the title the
mod was created with because renaming a listing does not rename its URL.
Matching stays exact; fuzzy matching against twenty-four thousand catalogue
names was considered and rejected as a false-positive machine. Found 38 mods
on the first build, including a Races bundle that had outgrown its original
five-race title. Held-out moved 57.3 to 57.4.

### author-catalogue-tier

**The author's other catalogued mods, as the tier below the listing.** Some
names defeat every tier: a dice set called "ElectricBlue" says nothing, its
listing does not exist, and its neighbours in submitted orders are
alphabetical accidents. But its author has ten catalogued mods and every one
is dice. An author with at least three categorised mods, at least eighty
percent of them in one group, places their otherwise-unplaceable mods with the
rest of their work, labelled `author` so it is never taken as evidence. Placed 29
mods at a cost of 0.1 held-out points, the same shape of trade as the listing
tier above: the metric rewards leaving unknown mods parked at the end, and a
mod placed in the right section beats a mod at the end of the file.

### one-gate-for-every-order

**One gate for every order, not one for orders that worked.** Broken orders used
to wait for a person on the reasoning that their value is the written diagnosis
and only a human can act on it. That is true and does not follow: the diagnosis
is posted to the issue either way, and holding the order never made anybody read
it. All the hold achieved was a corpus that waited on somebody being at a
keyboard.

What a broken order contributes decides whether that is safe. It adds presence,
and it adds the section headers and divider slots its submitter wrote, which is
real placement evidence. It never contributes sequence: `workingPositions` in the
miner is built from working orders alone, so no ordering is learned from an order
that did not run. The corpus had always treated them that way, so this changed
who presses the button rather than what the evidence means.

An order of either kind now lands if it leaves agreement intact and waits if it
does not, which is the gate that would notice harm and is unchanged. The
`approved` label still overrides a hold, because an order that drops agreement
can still be one a person wants kept. Issue #94 landed itself the same evening,
104 mods, agreement flat, no button pressed.

### caution-needs-two-orders

**The never-verified caution asks for two orders.** It fired on any mod seen once
in an order somebody reported as broken and never in one reported working, which
was 496 mods. A warning pointing at 496 things points at nothing, and only 35 of
them had ever been seen that way twice. It also got worse as the project got
better: every held submission adds broken orders, so the one-sighting bar grew
noisier exactly as the corpus grew more useful.

It now asks for two separate broken orders, and a row of the same name carrying
working installs answers it, since warning about a mod while the community
demonstrably runs something of that name is the least useful thing the page could
say. That is a much weaker claim than deciding two same-name UUIDs are one mod,
which stays open and undecided; all it records is that the name works for
somebody. Together: 496 mods to 34, with placement measured as untouched rather
than assumed, because the caution is advice and never an input to the sort.

### prose-is-discovery-not-authority

**Mod descriptions are not a usable source of ordering constraints.** A stratified
sample of 2,100 segments from 199,564 across 16,957 BG3 descriptions was labelled
by hand against a frozen codebook, and a parser was built on half of it and
measured once against the half it had never seen.

Detection generalised: on unseen descriptions it finds a segment carrying a load
order claim at precision 68 and recall 87, catching 34 of 39. Complete extraction
did not: a claim with every field right at once came out at precision 3.9 and
recall 4.5, two of forty-four.

That alone would argue for a human checking each result, but the corpus argues
against bothering. Scaled to the whole of Nexus the sample implies roughly 600
pairwise claims naming two identifiable mods, of which about half are a patch,
addon or variant ordered after its own base, which the requirements metadata
already gives us. Authors mostly say where their own mod goes rather than how it
relates to a named other one: 70 of 157 recorded claims were "put this at the
bottom", which is a region and not a pair.

The structural problem is worse than the yield. An author writes "load X after Y"
because they built X to patch Y, and whoever installs the patch installs the
base, so the pairs prose describes are largely the pairs that already appear
together in submitted orders. Prose is thinnest exactly where it was meant to
help, on pairs no player has installed together.

So no constraint derived from prose enters the masterlist automatically, and
since verifying one costs about as much as reading the page, prose mining is not
worth automating. The ceiling is roughly 250 to 300 new constraints in
the entire corpus and a better parser does not raise it. Full working in
[nexus-prose-findings.md](nexus-prose-findings.md).

### submitter-notes-recorded-not-acted-on

**What a submitter says about their own order is kept, and nothing reads it.** A
submission carries three things: the order, whether it worked, and whatever the
person wrote in the Notes box. The first two were recorded and the third was read
once by whoever handled the issue and then left there. Issue #130 says one mod
directly interferes with another, which no amount of reading the order itself
would reveal, and nothing in this repository could find that sentence.

The note now sits in the order's provenance record. 43 of 106 submission issues
carry one, 42 of those landed as corpus files, and the one that did not is a
rejected duplicate. It is stored as written, with filesystem paths stripped,
because a note is free text from a stranger landing in a file published under
CC0; that is a fourth copy of the scrub and the smoke test checks all four stay
in step.

Recorded is the whole of it. Nothing reads the field: the miner takes only
`sortedByVolo` from provenance, and rebuilding the masterlist with all 42 notes
present gives a file identical outside its timestamp. A note is one player's
reading of their own game, and turning "these two fight" into an `incompatible`
entry is a separate decision needing its own evidence, which
[caution-needs-two-orders](#caution-needs-two-orders) already sets the bar for.
The value here is that the sentence is now greppable instead of buried in an
issue thread.

The patch field went the same way, later and for a worse reason. Both forms
asked which game patch the order was played on, the endpoint wrote the answer
into every issue, and nothing read it back at all: twenty-three submitters had
answered, every one of them Patch 8 in four spellings, and every answer was
discarded. It is now kept as `patch` beside the note, with that one common
shape folded to one and anything else kept as typed. It is the best explicit
version evidence there is; the game build a full BG3MM export carries on its
base-game packages covers three orders in a hundred and fifty, since most
exports are the short format that omits it. Its worth is prospective. The
corpus spans one patch so far, which is why every answer agrees, and the day
a new patch splits it, this is what says which side of the split an order is
on, where the filing date would misattribute anyone submitting an older order
late.

### interface-passes-its-own-rules

**The interface was measured against a written standard rather than an opinion,
and the gaps that were real got fixed.** Every route was driven in a real
browser at 1280 and at 320 wide: contrast composited through the full ancestor
stack, target sizes against WCAG 2.2, transition properties, focus rings, form
labelling and landmarks.

Most of it already held. No text on any of the eleven routes falls below 4.5:1,
the worst pairing anywhere being 4.93; nothing animates a layout property;
focus rings never fade in. Four findings were real. A textarea on the submit
page had a placeholder and no label, so a screen reader announced an unnamed
field. The sorted order said nothing when it changed, which is a visual
event and was silent to anyone not watching it. Checkbox and radio rows were
20 pixels tall against a 24 pixel minimum. The accordion trigger carried
`transition-all`, which stood ready to animate whatever the open state changed.

The rest were the design disagreeing with itself. `--radius` is 0 because the
official BG3 site frames panels with thin borders and no corner radius
anywhere, and only `rounded-sm`, `rounded-md` and `rounded-lg` are wired to
that token. Everything else in Tailwind is a literal, and six places used one:
`rounded-full` on badges at 9999 pixels, and a 4 pixel `rounded` on the landing
screenshot, on every mod row in the sorted order, on the two loading skeletons
behind it, and on the export preview block. Sixty-two badges and fifty-nine mod
rows a page were the largest visual correction.

The row radius is worth naming separately, because it survived the first sweep.
Measuring `/optimise` before importing an order finds an empty state and
declares it clean, and the rows only exist once there is an order to draw. Any
check of a route that needs data has to load data first.

Four of the first pass's findings were the measurement being wrong rather than
the site. A 5 percent alpha overlay looked like an opaque background until the
stack was composited; a table flagged as overflowing was inside
`overflow-x-auto` and had simply not settled when it was measured; a focus ring looked like a failure because the deliberately transparent `outline` was measured
instead of the box-shadow that draws it. Trust the composited number, not the
first one.

### sorting-demo-shows-the-frame

**The section describing the section frame now shows one.** Three sections of
the landing page ran as heading and prose with nothing to look at, and the
first of them described the divider frame in two paragraphs. Six of the
masterlist's own groups now arrive scrambled and settle into the order VOLO
files them in.

The names and their sequence are read from the first six entries of the
masterlist's `groups` array rather than written for the page, so the
illustration is the product's own data and goes wrong if that data changes.

Sorted is the default state, not the end of the animation. That is what the
prerendered HTML carries, what a reader without JavaScript gets, and what
anyone with `prefers-reduced-motion` set sees, because a scrambled list is the
wrong thing to leave in a page for a reader who will never see it move. The
scramble is applied after mount and only when it is going to be animated away,
and the permutation is written down rather than generated so the prerendered
HTML and the browser agree.

It is the only motion on the site. Nothing was added to the bundle for it:
transform and opacity, one IntersectionObserver, no animation library. The
fonts are self-hosted to save 601ms and a scroll-motion dependency would have
given that back several times over for one effect on one section.

### rule-names-resolve-by-folder

**A curated rule can name a mod by its pak folder, and the miner and the
smoke test use the same lookup to resolve it.** Authors write their load
orders in whatever name they see, and that is the pak folder as often as the
page title. Sailor Cat's order says DreadOverlord and Valkrana's Necrobroker.
The corpus has both, as Dread Overlord (Nexus Version) and Valkrana's
Necrobroker Wizard Subclass, with the author's spellings as their folders.
The miner only looked at name and alternate name, so it reported both as mods
nobody had ever submitted and the author's edges for them never attached
(which is why Dread Overlord was being filed after a mod the author loads it
before). The smoke test had its own copy of the lookup with the same hole, so
neither could catch the other.

One lookup now, in scripts/curated-rules.mjs next to the loader: name, then
alternate names, then folder. Of the five names in the Valkrana and Siael
rules that did not resolve, three now do. The Animate Dead add-on had to be
renamed in the rule to what the corpus calls it, because its folder and its
title both put the words in a different order from the author's list. Trials
of Tav still does not resolve and will not until someone submits an order
with the original rather than the Reloaded version. Author edges went from
thirteen to sixteen. There is a fixture in the smoke test that resolves a
folder, an alternate name and a published name and reports an unknown one,
so the folder cannot quietly drop out of the lookup again.

### author-sequences-outrank-small-counts

**A mod author's published order only gets set aside on a real contradiction.
A community convention still goes on two witnesses.** The guard that lets
working orders overrule a published sequence was written for the wiki's
general load order and then applied to author sequences as well, on the
grounds that it barely touched them. On 12 October it did: #248 made it three
independent working orders against two on Siael's pair (Bloodtrail before
Illithid Dominion), the third of the three arranged by the game's own mod
manager, and the pair went. The incident below is what that did to intake.

The problem is what a working order actually tells you. It says that
playthrough did not break. It does not say the pair is safe; nobody may have
reached the content where it matters. An author saying their mod has to load
after another one is telling you how the mod is built. Those are not the same
weight of evidence and the guard was treating them as if they were.

So each sequence rule now says what kind of document it is. A `convention`
pair is set aside when two or more independent working orders have it and a
majority load it the other way, which is the bar the guard always had. An
`author` pair is set aside only when five or more have it and the other way
outnumbers the author's two to one. On the corpus as of 13 October that keeps
Siael's pair (three against two) and would still drop the Valkrana edge the
guard was originally measured on, if those counts came back.

Authors are not exempt, and should not be. Pages go stale, mods get
rewritten, and the Valkrana guard did find an edge players contradict
heavily. The point is that it should take more than a coin flip. Every pair
set aside is recorded in the masterlist's provenance with the count each way,
and the landing report names any pair the order being landed tipped, so the
next one gets read in the report and not out of a failed run.

### an-export-contains-everything-you-gave-it

**Every divider pak an order arrived with goes back out in the export, and
keeping them is the default.** It was not. The box was off unless ticked,
and even ticked, a divider whose mods scattered across several categories
once sorted was left out, on the reasoning that a divider in the wrong place
mislabels everything under it. That reasoning is fine as far as it goes and
it missed what BG3MM does with a pak that is absent from an imported order:
it lists it as disabled. Somebody with a hundred dividers imported VOLO's
export and found half their list switched off, and said so on Nexus, adding
that other tools had done the same to them. Not a flattering comparison and
a fair one.

So: an order that came in with its own divider paks keeps them unless the
person unticks the box, and the box says what unticking costs. Dividers
whose mods went to one category head that category as before. The rest stay
above the first of their mods in the new order, which is a worse label than
no label in exactly one way and a far better outcome than a pak quietly
disabled. Astra's set is still an opt-in, because those are paks the person
may not have installed. The foreign divider fixture in the smoke test now
has a scattered section in it and checks all three come back, the scattered
one above the first mod it headed.

## Rejected

Each experiment below quotes the figure it was measured against at the time,
so compare a result with its own baseline rather than with the current
headline. The 63.6 appearing here is the in-sample number from before held-out
evaluation existed; it is not comparable to the current figure at the top of this file.

### alias-joins-for-constraints

**Matching catalogue listings on a mod's previously seen names.** Both joins
between the masterlist and the catalogues match on a mod's current name only, so
a renamed mod loses its listing and every requirement that listing states.
Widening them to `alternateNames`, the other names the corpus has seen a mod
under, recovered 36 listings and twelve load-after edges.

It was reverted the same day, and the reason is worth more than the change was.
`alternateNames` are not previously published names. They are whatever any
submitter typed for that identity, including shorthand and generic words. One
submitter listed Sailor Cat's `Wish Spell` as plain `Wish`, which minted `wish`
as an alias; mod.io has an unrelated mod titled `Wish` by TarroBlackfeather that
declares a dependency on `Make a Wish` by a third author. So the join published
the claim that Wish Spell requires Make a Wish, as a hard edge, between two
strangers' mods. Both sit on divider 34.5, so that edge alone decided their order
and reversed it against the only submitted order holding both. The
corpus-contradiction guard could not catch it: it needs two witnesses and there
was one.

An ambiguity guard would not have saved it either. `wish` is unambiguous within
the masterlist; it is simply wrong. Generic words typed by submitters will keep
colliding with real catalogue titles, so the data is unsuitable for this by
construction rather than by accident.

The distinction to keep: the same field is safe for **placement** and unsafe for
**constraints**. Resolving an unknown name to a group is a soft guess where being
wrong costs a category, and `alternateNames` is used for that in the browser, where it recovers 260 names nothing else reaches. Turning it into a hard
ordering edge is a claim about two real authors' work that silently reorders
somebody's game. Same data, entirely different blast radius.

The renaming problem it set out to solve is already handled properly: the
crawlers record a listing's previous titles as aliases when a title actually
changes, which is authoritative in a way that submitter-typed names are not.

### community-wiki-orderings

**Adopting orderings from the BG3 community wiki.** Its general load order guide
is an independent convention, written by `somecookie` and last edited in October
2024, with no reference to Astra's dividers. Where it agrees with VOLO that is
genuine outside corroboration, and it agrees on almost everything: ImpUI first,
libraries early, fixes before items, races and classes as expanded content, heads
and hair among the visuals, dice last of them, Compatibility Framework last of
all. Compared by divider slot rather than by the `groups` array, which is only
the within-section tiebreak and looks like a contradiction if mistaken for the load order.

Two specific claims were tested against the corpus and both lost.

Its section 3.5 names six user interface mods in order. Players disagree on four
of the ten pairs, most clearly on Better Tooltips ahead of Dynamic Sidebar, 20
orders against 9. Two of the four edges survive arbitration and the one resting
on merit has 4 orders against 3, which is too thin to spend a hard constraint on.
Not added. Finding that gap is what produced the sequence arbitration guard.

Its section 2 puts new spells alongside items and fixes, well ahead of where VOLO
places them. Measured across 64 working orders holding enough spell mods to
judge: Equipment loads before Spells in 40 orders against 21, Armor in 26 against
17, with Clothing and Weapons at coin flips. VOLO's Spells at divider 47, behind
Equipment at 34.5, is what players actually do. The guide is not wrong so much as
coarser: its one section covers items, spells and fixes together, and players draw
a distinction it does not.

### glow-eyes-eotb-incompatibility

**Publishing the incompatibility the Unique Tav guide states.** That guide says
Astralities' Glow Eyes and Eyes of the Beholder are incompatible and that you must
choose one, and the KAVT manual says both need patches. `incompatible` in the
curated rules is empty, so this looked like its first real entry, and both UUIDs
were read directly from the paks rather than matched by name.

Ten corpus orders hold both mods. Nine of them are reported working. Whatever the
guides mean by incompatible, it is not what a warning on this page would say, and
publishing it would put a false caution on two real authors' work on the strength
of a document that the people playing the game contradict nine to one.

The mods the KAVT manual calls outright incompatible were checked afterwards
against both authors' catalogues and the corpus, and none of them is publishable
either. KAVT itself is well used: 37 orders hold it, 31 of them reported working.
Against that, Character Creation Overhaul has 4 installs and appears alongside
KAVT in two orders, one of them working. Extra Scars for Everyone has 2 installs
and never appears with it. More Makeup and Tattoos and Lemons Makeup and Tattoo
Non-Replacers are not in the masterlist at all.

One working order holding a supposedly incompatible pair is the same objection
that sank the Glow Eyes claim, only smaller. And never co-occurring is not
evidence of a conflict, for the reason already written down under the name twins:
absence is not a signal when the population is two installs. The manual may well
be right about all of them. The corpus cannot corroborate it, and this project
does not publish claims about other people's work on the strength of a document
alone.

### modio-over-vague-nexus

**Deferring to mod.io where the Nexus category is vague.** Nexus outranks mod.io
on every name both catalogues publish, which was never a measured choice: it is
simply the larger source. They disagree on 923 names, and 121 of those decide a
mod's group today. The disagreements lean one way, Nexus broad and mod.io narrow:
81 mods filed under Gameplay that mod.io calls Spells, 67 under Character
Customization it calls Heads, 37 it calls Hair. Those narrower names are divider slots, which this map exists to supply, so preferring them from those
three vague categories looked obviously right.

It is not. The rule moved 339 keys and 41 masterlist rows, 40 of them into a
different divider slot, and held-out agreement did not move at all: 65.0424
percent with and without, 11 orders improving and 9 getting worse. Reading all 41
by hand agrees. Most look better, and some are plainly wrong; Lone Wolf Mode is
not a spell.

Rejected, and worth stating why rather than only that. This is the standing
principle arriving again by a new route: a listing says what a mod **is**, and
where it loads is a different question. A more specific answer to the first is
not a better answer to the second. The measurement that settled it stayed: the
builder now reports how often the catalogues disagree and how many of those
disagreements reach a mod, and `--conflicts` lists them, so the question does not
have to be reopened from scratch.

### uncategorised-mods-in-place

**Keeping uncategorised mods in place.** Rather than sorting them to the end,
give them the position of the last categorised mod above them. Measured 61.8
against 63.6. Unplaced mods do cluster at the end of real orders.

### divider-vocabulary-classifier

**The divider vocabulary as a classifier.** Using the sub-divider labels
(Warlock, Tiefling, Waypoints, Summons) to place mods nothing else could reach.
Placed 67 mods, cost 0.7 points. Available behind `VOLO_DIVIDER_VOCAB=1`.

The first measurement of this was worthless: the pattern table had been written
through a JS string literal, which turned every `\b` into a backspace byte and
dropped every `\s`, so the rules matched text that cannot occur. Repaired and
re-measured, the conclusion held. `scripts/smoke-test.mjs` now asserts the
tables are reachable and internally consistent, which is the check that would
have caught it.

### astra-category-order-wholesale

**Astra's category order wholesale.** Replacing the learned sequence entirely
measured 60.4 percent against 63.6. Preserved on branch
`experiment/astra-order`.

The pattern across these: with so few working orders, the corpus is the binding
constraint, not the algorithm. More submissions beat more cleverness.

### split-mixed-families-into-groups

**Splitting Gameplay, Visuals and Bug Fixes into early and late groups.**
Proposed on the strength of the numbered scheme above and dropped before any
code was written, once it was clear the sort orders by divider slot and not
by group. Every mod in the three families already has a slot, and on pairs
inside each family the slots agree with players more often than the proposed
split would (61 against 55 for Gameplay, 63 against 54 for Bug Fixes, 57
against 47 for Visuals). A group split would only have changed the order of
mods that share a slot. Measured 5 December 2026 on 178 working orders.

### learned-slot-order

**Reordering Astra's 131 slots by where players put their mods.** The August
decision to use Astra's sequence as the skeleton said it cost about three
points against a learned order, on nine orders. Retested on 178: the same
slots and the same mod assignments, with the slots ordered by each slot's
median position in half the orders and scored on the other half, ten times.
Astra's numbering scored 74.7 and the learned order 74.2. The cost noted in
August has gone. Part of that is because many submitted orders are built on
Astra's dividers, so the corpus leans its way.

### corpus-pair-edges

**Load-after edges from pairs the players agree on.** Where five or more
independent working orders held two mods and at least 80 percent put them the
opposite way round from their slots, the later one got a hard load-after edge
on the earlier. The miner found 21,774 such pairs (50 more would have closed a
cycle) on 1,466 mods. In-sample agreement fell from 74.3 to 71.8, so held-out
was never run, and the masterlist grew from 5.0 MB to 8.5 MB. Each edge drags a
mod out of its slot and past everything in between, and thousands of those
moves pile up.

The test that suggested it was misread. With each order judged only by the
other orders, siding with the majority on every pair separately scores 85.0
against VOLO's 78.6 on the same pairs, and two thirds of VOLO's misses are
pairs the others agree on three to one or more. That looked like six points of
headroom. It is not reachable: those pairwise majorities contradict each other,
so no single order can agree with all of them.

### soft-slot-reassignment

**Moving a mod to the slot players actually use, or blending its own position
with its slot's.** Two gentler uses of the same evidence, both scored on ten
held-out halves against today's sort at 76.3. Moving any mod seen in five or
more training orders to the slot whose median position is nearest its own
scored 73.5; raising the bar to ten orders, 75.2. A sort key mixing the mod's
own median position with its slot's, weighted by how many orders it appears
in, scored 74.0 and 73.8 at two weightings.

Taken together, the four tests put the slot skeleton with community filing
close to the best a single order can do with this corpus. The two
levers left are the mods with no slot, which cause about a tenth of the
errors, and more submitted orders, which moved held-out agreement from 65.5 in
August to 68.4 in December.

## Reversed

### listing-categories-fallback

**Listing categories as a placement fallback.** Nexus and mod.io categories were
rejected on a 0.6 point loss, then adopted, because the measurement was
answering the wrong question. Held-out agreement is scored against orders that
already work, so any movement costs points and doing nothing scores well; a mod
parked at the end of the list because we know nothing about it is scored
generously precisely because unplaced mods cluster there. That is a statement
about the corpus, not about whether the sort is useful.

The rule now is that the dividers are the skeleton of the order whether or not
the divider paks are installed. Every mod earns a slot on that skeleton, from
where the community filed it, else what its name plainly says, because a name
can hit an exact slot, else its published category; the masterlist then orders
mods within a slot. Skeleton coverage
went from 967 of 3,008 mods to 2,662, and uncategorised from 650 to 338.

The cost, stated plainly: held-out agreement 60.3 to 57.5 percent. That figure
averages orders rather than mods, so a 41-mod order counts as much as a 999-mod
one; weighted by mods the gap is roughly a point. It is a knowing trade of a
metric fitted to nine orders for a structure a player can read.

### volo-sorted-not-evidence

**Orders VOLO sorted are not evidence of order.** Someone sorts with VOLO,
plays on the result, and submits it. That order looks like a second person
agreeing and contains nothing VOLO did not already believe, so counting it
raises every agreement figure while teaching the masterlist nothing, and each
round makes the next submission likelier to match.

Tagging the export cannot detect it. The real path is VOLO, then BG3MM, then
play, then export from BG3MM, then submit, and BG3MM rewrites the file. Two
signals are recorded instead: the submitter's own answer, and how closely the
sequence matches what VOLO would produce. The answer decides in both
directions, including when someone says they arranged it themselves and the
sequence happens to agree, because VOLO agreeing with a player is the goal
rather than a fault. Measurement only settles the unanswered cases, at 0.98.

The answer has three values since September 2026: arranged by hand, arranged
by the game's own mod manager, or sorted with VOLO. The first two are
independent of VOLO and count in full. They are kept apart because the game's
ordering is not a person's judgement either, and because the form had offered
only the other two, so anyone whose order the game arranged was choosing
between two untruths, and mostly chose to leave the question blank.

A flagged order still counts for which mods exist, whether they were played
together, and whether it worked. It is dropped from section headers, divider
evidence, neighbour inference and held-out scoring. Verified by flagging the
999-mod order: section-header placements fell from 1,641 to 983 and uncategorised
rose from 338 to 544, while it still counted among the nine working orders.
Those were the figures the day it was measured, and the corpus has moved since;
what matters is the shape of the change, not the exact numbers.

### numbered-scheme-measured-not-adopted

**A numbered load order scheme was scored against every landing from 13
October to 5 December 2026, then retired, because it had been compared with
the wrong part of VOLO.** The idea came from a community suggestion for a
Dewey style divider pack: hundreds for families, tens inside them. The scheme
measured here was not that pack and did not use its numbers. It answered the
question the suggestion raised, which was what such a scheme would look like
if the numbers came from the corpus and the catalogues.

Against VOLO's 26 broad groups it looked better. In-sample it scored 74.8
against 72.9 on the pairs both could judge, it held 72.5 over ten held-out
halves, and over 35 landings it came out ahead on 28. That gap held for seven
weeks, and it looked like the case for splitting Gameplay, Visuals and Bug
Fixes into early and late groups.

VOLO does not sort by its groups. It sorts by divider slot first and uses
the group only to break ties inside a slot, and every mod in those three
families already has a slot. Measured against the slots, on the same 20.5
million pairs across 178 working orders, VOLO scored 76.2 and the scheme 74.4.
Where only the scheme separated two mods it was right 52 percent of the time;
where only the slot did, 63 percent. Inside Gameplay, Bug Fixes and Visuals
the slots already do the split the scheme was credited with, and do it
better (61, 63 and 57 percent against 55, 54 and 47).

So the shadow measurement went, along with the script and the scheme file.
The log in `masterlist/numbered-scheme-log.json` stays, frozen, as the record.
The tens inside a hundred never carried much order (56 percent). The write-up and the page sent to the person
who suggested it were corrected the same day.

## Constraints that shaped the design

### no-per-request-network-calls

**No per-request network calls.** The first version scraped mod pages per mod
per request, sequentially. A thousand-mod list meant roughly eighteen minutes of
network and rate limiting, which was misdiagnosed as a large-dataset problem and
effectively killed it. External data is now crawled ahead of time into committed
JSON.

### a-pak-filename-is-not-a-second-mod

**One mod can ship under several names and one filename can outlive its title.**
KAVT, KAVT NVP and Unique Tav all ship a pak called `unique_tav.pak`, all declare
the folder `unique_tav`, and all carry the UUID
`4cb0fd40-7212-4fe9-8733-9a8dbc6637ae`. They are one identity: KAVT is Unique Tav
renamed, and NVP is its variant. Extracting the three archives into one directory
overwrites the same file three times, which is the same fact in a different form.

Worth recording because it was misread the other way round. The corpus contains
orders listing that mod as `unique_tav`, and VOLO resolving the name Unique Tav to
the KAVT row was taken for a bad alias of the kind that produced the `Wish`
mistake. It is not. The identity ladder had it right, and the paks confirm it.

The general rule: a shared name is only evidence of a shared mod when the UUID
agrees, and the UUID is in `meta.lsx` inside the pak. `scripts/pak-uuid.mjs` reads
it, so this is a lookup rather than an argument.

### ornaments-are-separators-at-three

**A divider is a divider whatever it is drawn with, and the run has to be three.**
Separator detection knew only ASCII, so an order built on 301 ornamented
dividers was reported back to its author as containing no section headers, and
all 301 entered the masterlist as mods with groups and divider slots. The
browser carried the same rule, so importing that order would have sorted its
dividers as mods and taken the structure apart. `mine-corpus.mjs` already named
that outcome as the one thing this must never do.

Three is measured, not chosen for neatness. At two the rule eats
`Lagardia's Arcane Presets`, a real mod whose author put a pair of ornaments in
front of the title, which is the same failure as the mod with four underscores
in its name. At four it stops seeing the three-character banners that same
submitter uses, catching 131 of 301 instead of all of them. Only three does
both.

Validated against every corpus row with the published Nexus and mod.io listings
as the control, on the rule that no name anyone has published may ever be read
as a header: zero were. Held-out agreement moved 65.4 to 65.3, which is the
price of no longer scoring several hundred rows that were never mods.

A wider ornament class was tried and dropped. It would have caught the last
three stragglers, from one submitter whose dividers open with a full stop and
mix star operators with halfwidth punctuation, at the cost of admitting ranges
that real CJK-titled mods use as brackets. Three rows is not worth a rule that
can delete somebody's mod, which is the same reasoning that rejected fuzzy name
matching.

None of this is the real fix for a divider set. Matching by UUID against a
known table is, the way Astra's are, and shape matching is only what catches the
ones we have not been given.

### missing-dependency-states-a-count

**A missing requirement states what the corpus saw, and the rule that would have
judged unknown ones was measured and thrown away.**

The proposal was to let a dependency VOLO cannot identify be judged from corpus
evidence, since only identified ones could ever be marked soft and the rest were
always reported in red. Both forms of it fail.

Resolving the assessment target by name as well as UUID makes exactly one more
requirement assessable out of 263, and it crosses no threshold. Zero severities
change. Testing presence by name is worse than useless: if identity resolution
failed, the presence test falls back to the same name and fails there too, so
measured absence is near 100 percent by construction. Nothing in the corpus
carries the literal string `BG3MCM`, while 73 working orders hold Mod
Configuration Menu, so the rule marks the most depended-on library in BG3
modding probably optional. It would also have closed the report that prompted
it by telling someone a mod they had installed was optional.

What was actually wrong was an identity defect, not an evidence gap. A mod
appearing in several orders is described by export formats that disagree about
how much they carry: one states a requirement with its UUID, another states the
same requirement as a bare name. Both were recorded, and the name-keyed copy
could never resolve, because those keys only match mods the corpus has no UUID
for. Two existed, and one user had both. Deduplicating them leaves every stated
requirement naming a mod we know, and removes the need for the alias that had
been written to paper over one of them.

The counts behind the soft flag are now kept rather than collapsed into it. A
card says "Of 33 working orders using these mods, 20 do not have it", or "All 5
working orders using these mods have it" where the red is right. 171 of 172
cards can cite a number. A colour asserts that an order is broken, which this
cannot know, and it fires on more than half the orders whose submitters say they
played on them; a number is checkable and lets the reader weigh it.

### ordering-prose-in-mod-descriptions

**Every published mod description was read, and almost nothing in them can be
used.** Authors do write down load order advice, and where the corpus has never
seen two mods together it is the only evidence there is, which is the argument
for reading it. So all 16,957 published descriptions carrying text were fetched
through the official API and put through a written spec: six patterns that each
say which mod loads first, and seven that refuse a sentence outright.

The funnel is brutal and most of the loss is correct. 9,245 sentences mention
loading; 1,174 are refused as instructions for the mod manager, advice about
loading a save, or statements about a category of mods rather than one mod;
7,773 match no pattern at all. 298 survive as candidates and 143 as edges. One
author pasting the same caveat across seventeen mods accounts for a fifth of
those, so the real figure is 114 distinct claims, 71 of them between two named
mods.

Then the join takes almost all of it. 60 of those 71 name a mod that cannot be
tied to anything the masterlist knows, because the catalogue is joined to the
masterlist by exact name and that reaches under a third of it. Three claims
repeat what working orders already show. One contradicts them, and is settled by
corpus arbitration in the players' favour, as it should be.

Seven claims cover pairs no submitted order has ever held together, which is the
entire yield. Read one by one, two are clean, two are the same claim written
twice, and three are wrong: a target resolved to `5.5e Spells` when the sentence
said `5e Spells`; a sentence reading "place it before Occultist" where "it" is
the named mod and not the subject, which inverts the edge; and the pasted caveat
again, on a mod it cannot apply to.

Three usable constraints, at about 43 percent precision, from the whole
catalogue. Nothing is generated from this, and an inverted edge reorders
somebody's game, so nothing here may be promoted without a person reading the
sentence.

The measurement was still worth making, because it moved the target. The
bottleneck is not the prose and never was: it is the name-based join between the
catalogue and the masterlist. Fixing that would release these 60 claims and a
proportional share of the 803 requirement edges already sitting in the catalogue,
which is a better return than any further work on patterns. Mod descriptions
also carry the module UUID in their manual-install blocks, which joins exactly
and without name matching, and is the most promising thread here. Measured over
the top 2,000 mods it yields about 156 new joins, not the 1,776 a 75 mod sample
first suggested; the head of the endorsement list is far richer than the tail,
and sampling it alone is sampling the answer.

### never-alter-mod-names

**Mod names are never altered.** They are matched against what players have
installed, so normalising or tidying a name silently drops the mod from sorting.

That holds even when a name is provably wrong. One mod of 9502 carries
`Disguise`, then U+00E2 U+2030 U+00A0, then `Polymorphed (Interrupt in
Disguise)`. Those three characters are the CP1252 reading of the bytes E2 89 A0,
which is UTF-8 for U+2260, the not-equal sign. Reversing the misreading produces
the title mod.io listing 4691460 uses. So the repair is demonstrable rather than
a guess, and it is still not made.

The names in this entry are written as codepoints because the repository audit
rejects non-ASCII in committed files.

Nothing here originates with us. The order uploaded to R2 already carried the
corruption, and its SHA-256 matches the hash recorded on issue #99, so what is
published is what the submitter's export produced. Three separate orders carry
the same bytes. Repairing the masterlist would also not hold, because the miner
rebuilds it from those files, so the change would have to live in the miner and
would then be editing submitted evidence on every run.

The name is stored as submitted. Matching is unaffected either way, because
`norm()` strips everything that is not a letter or digit before comparing. Anyone
who finds this and reaches for a fix is looking at the decision, not an oversight.

### console-load-orders

**Console load orders cannot be read or written, and this was asked properly.**
Larian Support was contacted on 10 August 2026 and the question was escalated to
a Community Manager through the Discord. The answers, over 12 to 15 August: there
is a `modsettings.lsx` on consoles, but no way to extract it or resubmit it once
modified; external software is not compatible with mods on consoles; and unless
everything is submitted through mod.io they cannot guarantee it would work. A
request for an order-import feature in the in-game Mod Manager was left open
rather than accepted, with an offer to reach out if it changes.

The limitation is architectural rather than a policy anyone could waive. Load
order is an input read at startup, so a mod cannot reorder the mods it was loaded
alongside; a `.pak` is data in the game's virtual file system with no filesystem
access; and Script Extender, the only thing on PC that has such access, is a
native DLL that cannot exist on a console. A utility mod that reads the order on
one run, sorts it and asks for a restart fails at every step, not just the write.

What remains viable needs nothing from Larian. Console mods come only from
mod.io, whose API exposes a user's subscriptions under their own authorisation,
so VOLO can read a player's mods and show them a recommended order to apply by
hand in the in-game Mod Manager. That is a load order guide that happens to be
generated. mod.io has no ordering concept either, so the write half is closed on
both sides.

That guide was considered and deliberately not built. Its best case is still a
player dragging a hundred and fifty entries by hand with a controller, and
reaching even that means adding mod.io accounts to a tool that today holds no
accounts, sets no cookies and asks nothing of anyone. That is a poor trade for a
feature whose ceiling is tolerable. The decision is not permanent, and it does
not need a controller test to revisit: the FAQ asks console players to say so on
Nexus or GitHub, and a queue of people asking is a better reason to build than
any measurement taken in advance.

### move-as-little-as-possible

**Move as little as possible.** A sorter that reshuffles a working load order
without cause is worse than useless.

### bg3-site-assets

**The official site's decorative files are served from this repository, and the
licensing question behind that is open rather than settled.** Recorded here so
nobody finds them later and takes them for an oversight.

`TRADEMARKS.md` reserves the VOLO name, logo and visual identity. The code is
MIT, the data CC0. The same boundary runs the other way: VOLO is a third party
tool and must not look like an official Larian product.

The rule at the start of the interface work was to reproduce geometry and never
ship an asset, and it held for two passes. Arcs, chamfers, tapers and bevels
were built from clip paths and gradients, and the hero cloud from generated
noise. On 11 September 2026 the maintainer compared that against the site,
judged it ugly, and chose the site's own files instead. A set of the
maintainer's own smoke and hero mask was tried the same day and withdrawn.

What was taken: 56 decorative files, about 1.25MB, under `public/assets/bg3` in
the folders the site serves them from, `btn`, `svg`, `faq`, `menu`, `mask`,
`jpg` and `png`. What was not: the logo, the key art and the fonts. Gothic A1 is
used and is not theirs to license, being on Google Fonts under the OFL; EB
Garamond likewise.

The press pack those files sit alongside carries no usage terms in any of its
five archives, so nothing grants this and nothing refuses it. That is the open
part. If it ever needs undoing, the geometry-only versions are in this
repository's history, on the `design/bg3-material` branch before 11 September.

One operational detail that outlives the decision: a file replaced after it has
been served needs a new name, because `public/_headers` caches `/assets/*` for a
year as immutable. Hence `about-hero-mask.v3.png`, `cloud-left.v2.png`,
`cloud-right.v2.png` and `cloud-left-flipped.v2.png`.

## Incidents

### cache-poisoning-2026-08-04

**Cache poisoning, 4 August 2026.** Twice in one day the site served HTML in
place of a JavaScript or CSS asset. Cause: during deployment propagation a
request for a not-yet-available asset gets `index.html` with a 200 status, and
our own `/assets/*` rule then told the edge to cache that answer for a year.
Fixed by capping asset cache at an hour and adding `verify-deploy.mjs`, which
detects and repairs it. A stronger fix, routing rules that return a real 404,
is still open.

### watcher-read-locked-2026-08-19

**The community watcher reported the word "Locked" as every comment, for weeks.**
It reads the Nexus posts tab, and a comment's text sits in
`comment-content-text`. The enclosing `comment-content` opens with a hidden
"Locked" label, so a pattern closing on the first `</div>` returned that label
every time. Nothing looked wrong: the comment count was right, the authors and
timestamps were right, and only the words were missing.

It was outside the repository at the time, on the reasoning that it was a
maintainer's aid scraping markup that is nobody's contract. The scraping part
holds. The conclusion did not: this is the only thing that says what players are
reporting, so a fault in it decides what never gets fixed. Two real bugs were
sitting in comments it had already fetched and rendered as "Locked".

It now lives in `scripts/`, its parser is separate from its fetching so a test
can hand it a saved page, and the smoke test asserts the body of a known comment
comes back rather than the label above it. Verified by restoring the old
selector and watching the test fail. Its state file stays uncommitted, being one
machine's reading history rather than project data.

### stranded-submission-2026-08-16

**A submission accepted and then lost, 16 August 2026.** Issue #105 was
validated, its submitter was told in writing that it had been merged, and the
order never reached the corpus. It sat that way for a day.

Landing rebases a submission onto whatever main holds once the rebuild
finishes. The order file is new, so it always applies. Every submission also
adds a record to `provenance.json`, a single sorted map they all share, so
issue #104 landing five minutes earlier moved the lines #105's patch expected
and the apply was refused. The run failed after the acceptance comment had
already been posted.

The collision was known. It is written up under the corpus pull requests as the
reason those branches were abandoned, where it was fixed by removing the
branches and left standing on the path every order actually takes.

The record is data rather than text, so it is now lifted by key before the
rebase and written onto whichever `provenance.json` is on main, which two
submissions cannot contend over. The judgement intake made is carried across
rather than recomputed, and #105 shows why that matters: it was a VOLO-sorted
order at 0.989 agreement, so recomputing it against a moved masterlist could
have changed whether it counts as independent evidence.

Both replay nets missed it, each for the same reason. They treated a comment
from the pipeline as proof the pipeline had handled the order, when it only
proves the pipeline spoke. A third pass now takes the filename out of the
acceptance comment and asks whether main holds that file.

### stale-session-export-2026-08-05

**Stale session export, 5 August 2026.** A user exported a 102-mod order after
importing a 59-mod file, because picking a file on the Submit page does not
re-import it and the Export page silently used the remembered session. Fixed by
naming the source import on the Export page and making persistence opt-in.

### phantom-requirements-2026-09-13

**Four libraries reported missing from every order, 13 September 2026.** An
export attached to issue #168 carried Mod Configuration Menu, Community
Library, Fade's Equipment Distribution and Goon's Library, and VOLO said all
four were absent, adding that 106 of 106 working orders lacked the first. The
figure was the clue: nobody had it, because it did not exist.

A "not working" submission on 9 September was a Mod Organizer mod list rather
than a load order: 1,254 lines, every one a Nexus page title with a plus or
minus in front, no UUIDs, no sections. Intake accepted it and the miner made
869 rows out of it. The nightly Nexus crawl then matched those rows to
listings exactly, because a listing's title is exactly what they were, while
the real rows, named after their paks, matched only loosely and the miner
takes exact matches alone. Every requirement stated on those listings went to
the phantom, and every player was told they lacked it.

The list is out of the corpus, taking the rows it introduced with it, and the
four listings are pinned to their real rows by hand: a requirement alias
carries a `nexusId` the miner now honours, where before the field was a note
to the reader. The same day's reports from one player also showed a 51-row
paste and a byte-identical repeat of the same order both landing beside the
full one; those are out too. Why the repeat landed at all is the next entry.

### dropped-and-doubled-submissions-2026-09-13

**Six reports lost and one order landed twice, 13 September 2026.** One player
filed fifteen placement reports in a day, six of them in eleven minutes.
Intake runs are serialised through one concurrency group, and GitHub keeps a
single pending run per group, replacing it whenever a newer one arrives, so
five of the six were cancelled before they started: no order landed, no reply
was posted, and nothing anywhere said so. Later the same afternoon a run
checked out the commit its issue event was raised at, several landings old by
the time it ran, found no copy of an order that was already in the corpus, and
pushed a second one; the landing step rebases onto the real tip, so the push
went through.

Checkout now takes main as it stands when the run starts. The replay net had
keyed on the submission label alone, so it could not see a placement report;
it now looks for anything intake would take and dispatches the oldest it has
never answered, one at a time and only when nothing is queued, so it can never
be the run that evicts a real one. It is scheduled every twenty minutes, and
GitHub runs it six or seven times a day, which is exactly what it did on the
hourly schedule before; the cron line states an intent the scheduler does not
keep, so the delay a dropped submission can wait is hours, not minutes.

Two guards ride with it. A Mod Organizer list is refused by the parser, on the
site and at intake alike, with a pointer to the export that is wanted. And an
order contained in one the same person sent in the last fortnight is refused
as a fragment of it; the reverse case, a full order arriving after its
fragment, is named in the acceptance report for a person to tidy, because the
landing step replays only the new file as a patch and cannot carry a deletion.

The checkout fix had a twin. One submission starts two runs, `opened` and
`labeled`, and the second had always validated against the stale tree, landed
nothing because the first had, and posted nothing because its report matched
the first's word for word. Reading main as it stands, the second run found the
first's file and rejected the order as a duplicate of itself, twenty seconds
under the acceptance. Six submissions read that way before it was noticed, all
from the maintainer's own account. Intake now recognises a duplicate that
carries its own issue number as this submission already landed, and hands the
workflow a silent gate that posts nothing.

### replay-net-could-not-dispatch-2026-09-16

**The replay net failed on every run for fifteen days, 16 September to 2
October 2026.** It dispatches intake with `gh workflow run`, which needs the
`actions: write` permission, and its permissions block never granted it. The
sweep it was folded from two days earlier had the grant; the fold dropped it.
Nothing noticed, because the net had nothing to dispatch until a burst of five
submissions on the evening of 16 September lost #209, at which point every run
tried to replay #209, was refused with a 403, and failed before its other two
passes could run. Ninety runs, ninety failures, and no reader of the Actions
tab in that fortnight. A second burst on 29 September then lost #233 and #234
the same way and left #235 accepted but unlanded, which the dead net would
have caught within hours.

The grant is in place, and the four were replayed by hand. The landing of the
fourth, #235, had failed for a separate reason, recorded in the commit that
fixed it: the corpus test counted a declared dependency on Compatibility
Framework as a violation while the sort was honouring the framework's
late-loader flag, and that order was the first full export to declare one.

What was missing was not a check but a reader: a scheduled workflow that fails
quietly looks, from the issue list, exactly like one that has nothing to do.

### sequence-check-failed-every-landing-2026-10-12

**Intake could not land anything from 15:30 on 12 October 2026 until the
smoke test was corrected.** Submission #248, a 127-mod order arranged by the
game's own manager, loads Illithid Dominion before Path of Undeath - Bloodtrail.
That made three independent working orders against two, which is enough for
the miner's guard: a published pair that working orders contradict is dropped
from the masterlist, and the edge from Siael's page went. The smoke test then
sorted the same sequence and failed on the pair it had just lost, because it
asserted the rule as written rather than the masterlist as built. Both twin
runs failed at the landing step, the acceptance report had already been
posted, and the replay net failed the same way three hours later and would
have gone on failing every few hours.

The guard was doing what it was built to do and the test had not caught up
with it. Players win over a document, whoever wrote it, and a test that
argues with that is testing the rules file rather than the product. The
sequence check now reads each pair off the masterlist, notes a dropped pair,
and only fails where an edge the masterlist does carry is not honoured by
the sort.

Worth knowing: two witnesses is a deliberately low bar and this pair fell on
three against two, on a page where the author states the order for their own
mods. If that bar is ever raised for author sequences (it was, the next day,
see author-sequences-outrank-small-counts) it is a miner change and nothing
else. The test follows whatever the miner decides.

### crawl-blocked-by-a-mod-name-2026-10-27

**The catalogue crawl failed every day from 27 October to 2 November 2026,
and the catalogues stood still at 26 October.** The crawl itself worked. It
listed both catalogues, regenerated the masterlist, and then failed its own
landing because the repository audit found three Korean characters in the
regenerated coverage report: a mod with a Korean title had reached the
report for the first time. The audit exempts files that repeat other
people's text verbatim from the non-ascii rule, submitted orders and the
catalogues and the masterlist among them, and nobody had told it the
coverage report was one of those. Six runs, six identical failures, and no
reader of the Actions tab for a week, which is the replay net incident's
lesson not yet learned for the crawl.

The report is on the list now. What the week cost: every mod published or
renamed after 26 October was unknown to VOLO, and two placement reports in
that week were for mods the catalogue would otherwise have placed. The
intake landings kept working throughout, because a submission regenerates
the masterlist from the catalogues it has rather than crawling, so the
corpus grew while the catalogues did not.

### nexus-key-rejected-2026-10-16

**From 16 October to 5 December 2026 the crawl added no new Nexus listings,
and every run passed.** Nexus started answering the API key with 401 on 16
October. The listing crawl, the masterlist search and the requirements crawl
each logged "status 401, stopping" and exited cleanly, so the step was green
and so was the run. The Nexus catalogue stayed at 22,662 listings for seven
weeks while mod.io grew every day. The key in the repository secret and the
one in the local .env were both dead, which points at a revoked or expired
key rather than a change at Nexus.

Nexus's GraphQL API serves the same read queries without a key. All three
scripts now go through scripts/nexus-api.mjs, which sends the key when there
is one. When Nexus rejects it, the helper puts a warning on the Actions run
and in the step summary, then sends the rest of that run's requests without
the key. The first crawl with it, run locally against the dead key, added
1,066 listings in 18 seconds.

The key still needs replacing: an anonymous caller gets no quota headers, so
the crawl cannot see how close it is to a limit. The warning will appear on
every run until the secret and the .env have a working key.

The replay net in September and the coverage report in October failed the
same way: a scheduled job stopped working and its runs stayed green. This one
went unnoticed for seven weeks because the 401 only appeared in the step log.
It now shows as a warning on the run page.
