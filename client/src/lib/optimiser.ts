/**
 * The load order optimiser.
 *
 * Groups define the broad shape of the order. Dependencies declared in mod
 * metadata are hard constraints. Anything not covered by either stays where the
 * user put it.
 *
 * This is Kahn's algorithm over the dependency graph, with the ready set ordered
 * by group rank then original position. That ordering gives three properties:
 *
 *   1. Declared dependencies are never violated, because they are graph edges.
 *   2. Group order is honoured wherever dependencies allow.
 *   3. Mods move as little as possible. Reshuffling a working load order without
 *      cause destroys the user's trust in the result.
 *
 * Runs in O(V + E). Materialising group relations as pairwise edges would be
 * O(n^2) and is not needed.
 */

import dividers from './dividers.json';
import type {
  Mod, Masterlist, MasterlistPlugin, SortResult, Placement, Reason, Issue, GroupName,
  ExternalListing, ModRef,
} from './types';

const DEFAULT_GROUP = 'unsorted';

/**
 * Last-resort classification for mods the masterlist has never seen.
 *
 * Each entry names the exact divider slot the mod belongs on, and its group
 * name must match the masterlist vocabulary exactly. A typo'd group does not
 * push the mod to the end, because the slot still places it; it loses only the within-slot ranking, and silently, so the smoke test checks
 * every entry against the group list.
 * The dividers are the skeleton of the order whether or not the divider paks
 * are installed, so a feat mod belongs at 045 Skillset Feats; filing it under
 * "Classes" would land it on the 056 category marker, below every spell.
 *
 * Kept deliberately in step with NAME_PATTERNS in scripts/mine-corpus.mjs.
 * That table classifies the corpus at build time and this one classifies
 * whatever the user imports that the corpus has never seen; if they disagree,
 * the same mod sorts differently depending on how it arrived.
 *
 * First match wins, so the list runs most specific first.
 */
const NAME_PATTERNS: [RegExp, GroupName, number][] = [
  [/script\s*extender|nativemodloader|native mod loader|^bg3se|^mod\s*fixer/i, 'Utilities', 19],
  [/improvedui|^impui/i, 'User Interface', 1],
  [/hotbar|tooltip|sidebar|inventory ui|\bui\b|interface|topbar|context menu/i, 'User Interface', 5],
  [/volitioncabinet|volition\s*cabinet/i, 'Resources', 7],
  [/communitylibrary|community\s*library/i, 'Resources', 8],
  [/materiallibrary|material\s*library/i, 'Resources', 10],
  [/mod configuration menu|^bg3mcm|\bmcm\b/i, 'Resources', 14],
  [/compatibility\s*framework/i, 'Bottom of Load Order', 105],
  [/^lib[A-Z]|modders?\s*resource|framework$|framework\b/i, 'Resources', 15],
  [/waypoint/i, 'Utilities', 18],
  [/encounter|miniboss/i, 'Gameplay', 31],
  [/\bfeats?\b/i, 'Classes', 45],
  [/\babilit(y|ies)\b/i, 'Spells', 46],
  [/summon|familiar/i, 'Spells', 49],
  [/\bspell|cantrip|\bmagic\b/i, 'Spells', 47],
  [/(?=.*subclass)(?=.*barbarian)/i, 'Classes', 58.01],
  [/(?=.*subclass)(?=.*\bbard\b)/i, 'Classes', 58.02],
  [/(?=.*subclass)(?=.*cleric)/i, 'Classes', 58.03],
  [/(?=.*subclass)(?=.*druid)/i, 'Classes', 58.04],
  [/(?=.*subclass)(?=.*fighter)/i, 'Classes', 58.05],
  [/(?=.*subclass)(?=.*\bmonk\b)/i, 'Classes', 58.06],
  [/(?=.*subclass)(?=.*paladin)/i, 'Classes', 58.07],
  [/(?=.*subclass)(?=.*ranger)/i, 'Classes', 58.08],
  [/(?=.*subclass)(?=.*rogue)/i, 'Classes', 58.09],
  [/(?=.*subclass)(?=.*sorcerer)/i, 'Classes', 58.1],
  [/(?=.*subclass)(?=.*warlock)/i, 'Classes', 58.11],
  [/(?=.*subclass)(?=.*wizard)/i, 'Classes', 58.12],
  [/subclass/i, 'Classes', 58],
  [/\bclass(es)?\b|deity|deities/i, 'Classes', 56],
  [/(?=.*subrace)(?=.*half.?orc)/i, 'Races', 53.05],
  [/(?=.*subrace)(?=.*half.?el(f|ves))/i, 'Races', 53.04],
  [/(?=.*subrace)(?=.*dragonborn)/i, 'Races', 53.11],
  [/(?=.*subrace)(?=.*tiefling)/i, 'Races', 53.09],
  [/(?=.*subrace)(?=.*gith)/i, 'Races', 53.1],
  [/(?=.*subrace)(?=.*drow)/i, 'Races', 53.03],
  [/(?=.*subrace)(?=.*(dwarf|dwarves|duergar))/i, 'Races', 53.07],
  [/(?=.*subrace)(?=.*gnome)/i, 'Races', 53.08],
  [/(?=.*subrace)(?=.*halfling)/i, 'Races', 53.06],
  [/(?=.*subrace)(?=.*el(f|ves))/i, 'Races', 53.02],
  [/(?=.*subrace)(?=.*human)/i, 'Races', 53.01],
  [/subraces?/i, 'Races', 53],
  [/tiefling|githyanki|dragonborn|drow\b/i, 'Races', 52],
  [/\braces?\b/i, 'Races', 51],
  [/hair|beard/i, 'Hair', 64],
  [/\bheads?\b|\beyes?\b|\bfaces?\b/i, 'Heads', 63],
  [/\bbod(y|ies)\b|skin\s*tone/i, 'Bodies', 99],
  [/tattoo|makeup|\bscars?\b/i, 'Character Customization', 100],
  [/\bhorns?\b/i, 'Character Customization', 65],
  [/\btails?\b|\bwings?\b/i, 'Character Customization', 66],
  [/piercing/i, 'Character Customization', 67],
  [/preset|character\s*creat/i, 'Character Customization', 61],
  [/\bdyes?\b/i, 'Dyes', 38],
  [/outfit|clothing|clothes|camp\s*(clothes|outfit)/i, 'Clothing', 37],
  [/underwear|lingerie/i, 'Clothing', 41],
  [/armou?r/i, 'Armor', 36],
  [/weapon|\b(?:great|long|short|broad|bastard)?swords?\b|\bblades?\b|\bbows?\b|dagger|scimitar|rapier|halberd|glaive|\bmaces?\b|\b(?:battle|great|hand|war)?axes?\b|\b(?:war)?hammers?\b|\bspears?\b|crossbow/i, 'Weapons', 42],
  [/jewel|amulet|\brings?\b|earring/i, 'Accessories', 40],
  [/cloak/i, 'Accessories', 35],
  [/instrument|\blute\b|\bflute\b/i, 'Equipment', 39],
  [/equipment|\bgear\b|basket.*equipment|container/i, 'Equipment', 43],
  [/astarion/i, 'Companions', 71],
  [/\bgale\b/i, 'Companions', 72],
  [/halsin/i, 'Companions', 73],
  [/jaheira/i, 'Companions', 74],
  [/karlach/i, 'Companions', 75],
  [/lae.?zel/i, 'Companions', 76],
  [/minsc/i, 'Companions', 77],
  [/minthara/i, 'Companions', 78],
  [/shadowheart/i, 'Companions', 79],
  [/\bwyll\b/i, 'Companions', 80],
  [/scratch|owlbear\s*cub/i, 'Companions', 81],
  [/companion/i, 'Companions', 82],
  [/\bnpcs?\b/i, 'NPC', 23],
  [/\bquests?\b/i, 'Quests', 25],
  [/\bposes?\b/i, 'Animations', 86],
  [/animation|\bidles?\b/i, 'Animations', 83],
  [/\bdice\b/i, 'Dice', 90],
  [/audio|sound|music|voice/i, 'Audio', 92],
  [/\bvfx\b|visual/i, 'Visuals', 11],
  [/texture/i, 'Visuals', 10],
  [/colou?rs?\b/i, 'Visuals', 62],
  [/\bpatch(es)?\b|compatibility|\bfix(es)?\b|hotfix/i, 'Bug Fixes', 98],
];

/**
 * A mod name as the patterns need to see it.
 *
 * Authors write "FeatsOverhaul" and "Essential_Feats" as often as "Extra
 * Feats", and a word boundary matches neither of the first two. The mod's real
 * name is never altered, only this throwaway copy used for matching.
 */
function searchableName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ');
}

/**
 * A link to where a load order was published, worded for the site it is on.
 *
 * The address is typed by hand into the rules file, so anything that does not
 * parse as an https address gets no link.
 *
 * @param source The address from the rules file, if the rule has one.
 * @returns The link to show, or null when there is nothing safe to link.
 */
export function sourceLink(source?: string): { href: string; label: string } | null {
  if (!source) return null;
  let url: URL;
  try { url = new URL(source); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^www\./, '');
  const site = host === 'nexusmods.com' ? 'Nexus' : host === 'mod.io' ? 'mod.io' : host;
  return { href: url.href, label: `Read it on ${site}` };
}

type SequenceEdge = NonNullable<MasterlistPlugin['loadAfter']>[number];
type SequenceKind = SequenceEdge['kind'];

/**
 * The mods in the user's list that a published sequence puts a mod after.
 *
 * Each edge is followed through mods the user does not have, so the chain
 * still holds when one in the middle is missing. A step from a community
 * convention makes the whole chain a convention. The link is kept only when
 * every step came from the same page, because a chain that crosses from one
 * published order into another has no single page that says it.
 *
 * @param edges The mod's loadAfter edges from the masterlist.
 * @param presentFor Finds the user's copy of a referenced mod, if they have one.
 * @param byUuid Masterlist rows by uuid, for following a missing mod's own edges.
 * @returns One entry per mod reached, with the kind and the page to cite.
 */
function bridgeSequence(
  edges: SequenceEdge[],
  presentFor: (ref: ModRef) => Mod | undefined,
  byUuid: Map<string, MasterlistPlugin>,
): { target: Mod; kind: SequenceKind; source?: string }[] {
  const found = new Map<string, { target: Mod; kind: SequenceKind; source?: string }>();
  const seen = new Set<string>();
  const walk = (edge: SequenceEdge, kind: SequenceKind, source: string | undefined) => {
    if (seen.has(edge.uuid)) return;
    seen.add(edge.uuid);
    const target = presentFor(edge);
    if (target) {
      if (!found.has(target.uuid)) found.set(target.uuid, { target, kind, source });
      return;
    }
    for (const next of byUuid.get(edge.uuid)?.loadAfter ?? []) {
      const nextKind = kind === 'convention' || next.kind === 'convention' ? 'convention' : kind;
      walk(next, nextKind, next.source === source ? source : undefined);
    }
  };
  for (const edge of edges) walk(edge, edge.kind, edge.source);
  return [...found.values()];
}

/**
 * Rank groups from their `after` relations rather than array order, so that
 * reordering the masterlist by hand cannot silently change how mods sort.
 */
function rankGroups(masterlist: Masterlist): Map<GroupName, number> {
  const groups = masterlist.groups ?? [];
  const byName = new Map(groups.map(g => [g.name, g]));
  const rank = new Map<GroupName, number>();
  const visiting = new Set<GroupName>();
  let next = 0;

  const visit = (name: GroupName) => {
    if (rank.has(name) || visiting.has(name)) return;
    visiting.add(name);
    for (const dep of byName.get(name)?.after ?? []) visit(dep);
    visiting.delete(name);
    rank.set(name, next++);
  };

  for (const g of groups) visit(g.name);
  rank.set(DEFAULT_GROUP, rank.get(DEFAULT_GROUP) ?? next);
  return rank;
}

/**
 * The group a divider slot belongs to, for a slot somebody picked by hand.
 *
 * Only the badge and the group tiebreak need it: the slot itself decides where
 * the mod sits. Built by reversing the group-to-slot map, so it answers for
 * every slot a group is mapped to, and falls through for the rest.
 */
const SLOT_GROUPS: Map<number, GroupName> = (() => {
  const byGroup = dividers.byGroup as Record<string, { num: number } | undefined>;
  const out = new Map<number, GroupName>();
  for (const [name, slot] of Object.entries(byGroup)) {
    if (slot && !out.has(slot.num)) out.set(slot.num, name);
  }
  return out;
})();

const groupForSlot = (num: number): GroupName | undefined => SLOT_GROUPS.get(num);

/*
 * The slot decides where a mod sits, and it is finer than the group: calling a
 * feats mod "Classes" is true but is not the reason it sits where it does,
 * and it looks wrong to anyone who knows the taxonomy.
 */
const SLOT_LABEL: Map<number, string> = new Map(
  (dividers.all as { num: number; name: string }[]).map(d => {
    const parts = d.name.split(String.fromCharCode(183)).map(p => p.trim());
    let leaf = parts[parts.length - 1] ?? d.name;
    // Catch-all leaves are meaningless alone: "Other" says nothing, "UI Other"
    // says where. The section is the second segment, after the number.
    if (/^Other/i.test(leaf) && parts.length >= 3) leaf = `${parts[parts.length - 2]} ${leaf}`;
    return [d.num, leaf.replace(/[^\x20-\x7E]/g, '').trim()];
  }),
);

/**
 * The short name of a divider slot, as a sorted row shows it.
 *
 * @param num The slot number, if the mod has one.
 * @returns The slot's name, such as "Spells" or "UI Other", or undefined.
 */
export function slotLabel(num?: number): string | undefined {
  return num === undefined ? undefined : SLOT_LABEL.get(num);
}

/**
 * Index the masterlist by UUID, then by normalised name, then by folder.
 *
 * The folder index exists because a pak's folder and the name it publishes
 * under are frequently different things, and a declared dependency can name
 * either. Mod Configuration Menu ships in a folder called BG3MCM, so a mod
 * requiring "BG3MCM" matches nothing by name while the mod itself sits in the
 * user's list. Folders are kept in their own map rather than folded into the
 * name index so a folder can never shadow a real name.
 */
function indexMasterlist(masterlist: Masterlist) {
  const byUuid = new Map<string, MasterlistPlugin>();
  const byName = new Map<string, MasterlistPlugin>();
  const byFolder = new Map<string, MasterlistPlugin>();
  const verifiedNames = new Set<string>();
  for (const p of masterlist.plugins ?? []) {
    if (p.uuid) byUuid.set(p.uuid, p);
    const key = p.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (key && !byName.has(key)) byName.set(key, p);
    const folder = (p.folder ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (folder && !byFolder.has(folder)) byFolder.set(folder, p);
    /*
     * One name is carried by two real UUIDs often enough to matter, and byName
     * keeps only the first row it meets, so the second is invisible here. That
     * is tolerable for placement, where either row answers the question, and
     * wrong for the never-verified caution, which would warn about a mod while
     * the community demonstrably runs something of that name successfully.
     * Deciding the two rows are one mod is a much stronger claim than this, and
     * is deliberately still open; all this records is that the name works for
     * somebody.
     */
    if (key && (p.evidence?.workingInstalls ?? 0) > 0) verifiedNames.add(key);
  }

  /*
   * Names a mod has also been published under, added only where nothing already
   * answers to them.
   *
   * A renamed mod goes on being listed under its old name by everyone who has
   * not updated, so a stale pak matched nothing and fell through to whatever the
   * next rule guessed. UUID covers most of that, so it never showed; a thin export has no UUID, and
   * then the name is all there is. 260 of the corpus's 332 alternate names reach a mod nothing else reaches.
   *
   * Two passes, so a canonical name always wins its own key: 64 of the alternates
   * collide with a name some mod publishes under, and an alias must never
   * displace it.
   */
  for (const p of masterlist.plugins ?? []) {
    for (const alias of p.alternateNames ?? []) {
      const key = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (key && !byName.has(key)) byName.set(key, p);
    }
  }

  return { byUuid, byName, byFolder, verifiedNames };
}

/**
 * Group from the mod's own listing on Nexus or mod.io, or null.
 *
 * Nexus wins when both list the name, matching the miner. The catalogues key
 * by lowercased alphanumeric name, the same normalisation the masterlist
 * name index uses.
 */
function listedGroup(name: string, listing?: ExternalListing | null): GroupName | null {
  if (!listing) return null;
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!key) return null;
  // Own properties only: parsed JSON objects still inherit Object.prototype,
  // and a mod named "Constructor" would otherwise read a function out of the
  // table instead of missing cleanly.
  const index = Object.hasOwn(listing.nexus, key) ? listing.nexus[key]
    : Object.hasOwn(listing.modio, key) ? listing.modio[key]
    : undefined;
  const group = index === undefined ? undefined : listing.groups[index];
  return group ?? null;
}

/**
 * Sorts a load order, and says why every mod ended up where it did.
 *
 * Nothing here reaches the network or the disk. The masterlist and the
 * catalogues arrive as arguments so the same call can be made from a browser,
 * from the smoke test, and from intake, and all three get identical answers
 * from identical inputs.
 *
 * Four sources decide a mod's place, and they are consulted in this order: a
 * slot the user picked for their own list, the masterlist, a name pattern, and
 * finally the mod's own Nexus or mod.io listing. Whatever answers first wins,
 * and the `groupSource` on each placement records which one did, so a keyword
 * guess is never displayed as though it were evidence.
 *
 * Declared dependencies are hard edges over the top of all of it, except where
 * the corpus has shown that requiring a mod does not mean loading after it.
 */
export function sortLoadOrder(
  mods: Mod[],
  masterlist: Masterlist,
  listing?: ExternalListing | null,
  /**
   * Divider slots the user picked for their own mods, by uuid.
   *
   * Outranks everything, including a maintainer's rule, because it is their
   * load order and they are looking at the mod. Kept in the browser and never
   * sent anywhere: a slot chosen here changes this sort and nothing else.
   */
  assigned?: Record<string, number>,
): SortResult {
  const rank = rankGroups(masterlist);
  const { byUuid, byName, byFolder, verifiedNames } = indexMasterlist(masterlist);
  /*
   * Own properties only. A parsed JSON object still inherits Object.prototype,
   * so a mod requiring "constructor" would otherwise read a function out of
   * the table and be treated as resolved.
   */
  const rawAliases = masterlist.requirementAliases ?? {};
  const aliases: Record<string, string> = Object.create(null);
  for (const key of Object.keys(rawAliases)) aliases[key] = rawAliases[key];

  const rawSatisfied = masterlist.requirementSatisfiedBy ?? {};
  const satisfiedBy: Record<string, string[]> = Object.create(null);
  for (const key of Object.keys(rawSatisfied)) satisfiedBy[key] = rawSatisfied[key];
  const issues: Issue[] = [];

  // Step 1: assign a group to every mod.
  const group = new Map<string, GroupName>();
  const groupSource = new Map<string, Placement['groupSource']>();
  /** Slot read off the mod's name, for mods the masterlist has never seen. */
  const guessedDivider = new Map<string, number>();
  const confidence = new Map<string, number>();
  const resolvedUuid = new Map<string, string>();
  /**
   * The masterlist row for one of the user's mods, by any identity it has.
   *
   * Everywhere else in this file a mod is looked up by UUID and then by name,
   * because a thin export carries no UUID and the mod is still the same mod.
   * The two places that read a mod's declared dependencies looked it up by
   * UUID alone, which is the one lookup a thin export always fails. Dependencies
   * are the only hard constraint the sorter has, so those users silently got
   * none of them: one 736 mod export loses 117 edges, 60 of its mods dropping
   * every requirement the masterlist holds for them.
   */
  const masterlistEntry = (mod: Mod) =>
    byUuid.get(mod.uuid)
    ?? byName.get(mod.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
    ?? (mod.folder ? byFolder.get(mod.folder.toLowerCase().replace(/[^a-z0-9]/g, '')) : undefined);

  let known = 0;

  for (const mod of mods) {
    const entry =
      byUuid.get(mod.uuid) ??
      byName.get(mod.name.toLowerCase().replace(/[^a-z0-9]/g, ''));

    // Imports without a UUID column get synthetic name: keys. When the name
    // matches a masterlist entry that knows the real pak UUID, recover it so
    // the export can round-trip into BG3MM. Masterlist entries mined from thin
    // exports carry synthetic keys of their own, and those must never be
    // written into an export as if they were pak UUIDs.
    if (entry?.uuid && !entry.uuid.startsWith('name:') && mod.uuid.startsWith('name:')) {
      resolvedUuid.set(mod.uuid, entry.uuid);
    }

    const mine = assigned?.[mod.uuid];
    if (mine !== undefined) {
      group.set(mod.uuid, groupForSlot(mine) ?? 'Miscellaneous');
      groupSource.set(mod.uuid, 'you');
      guessedDivider.set(mod.uuid, mine);
      known++;
      continue;
    }

    if (entry && entry.group !== DEFAULT_GROUP) {
      group.set(mod.uuid, entry.group);
      if (entry.evidence?.source === 'inferred') {
        groupSource.set(mod.uuid, 'inferred');
        if (entry.evidence.confidence) confidence.set(mod.uuid, entry.evidence.confidence);
      } else if (entry.evidence?.source === 'external-category') {
        // Read off a Nexus or mod.io listing, not from anyone's played order.
        groupSource.set(mod.uuid, 'listing');
      } else if (entry.evidence?.source === 'author-catalogue') {
        // Placed by the author's habit across their other catalogued mods,
        // which is weaker than this mod's own listing and labelled apart.
        groupSource.set(mod.uuid, 'author');
      } else if (entry.evidence?.source === 'name-pattern'
        || entry.evidence?.source === 'divider-vocabulary') {
        // Both are read off the mod's title. A keyword guess must never be
        // indistinguishable from evidence, whichever vocabulary produced it.
        groupSource.set(mod.uuid, 'name-pattern');
      } else if (entry.evidence?.source === 'curated') {
        // A maintainer's hand-written rule, labelled so a reader can tell a
        // person's judgement from a crowd's habit.
        groupSource.set(mod.uuid, 'curated');
      } else {
        groupSource.set(mod.uuid, 'masterlist');
      }
      known++;
      continue;
    }
    if (entry) known++;

    // Same ladder as the miner: an exact slot read off the name first, then
    // the mod's own listing on Nexus or mod.io. The name patterns carry a
    // divider slot, which is finer than the coarse category a listing gives.
    const guessed = NAME_PATTERNS.find(([re]) => re.test(searchableName(mod.name)));
    if (guessed) {
      group.set(mod.uuid, guessed[1]);
      groupSource.set(mod.uuid, 'name-pattern');
      guessedDivider.set(mod.uuid, guessed[2]);
      continue;
    }

    const listed = listedGroup(mod.name, listing);
    group.set(mod.uuid, listed ?? DEFAULT_GROUP);
    groupSource.set(mod.uuid, listed ? 'listing' : 'default');
  }

  // Step 2: build the dependency graph. An edge from dep to mod means the dep
  // must be emitted first.
  const present = new Map<string, Mod>();
  const byNormName = new Map<string, Mod>();
  // The user's own mods by pak folder, for dependencies that name the folder
  // rather than the published title. First writer wins, matching the name
  // index, so an earlier mod is not displaced by a later one sharing a folder.
  const byNormFolder = new Map<string, Mod>();
  for (const m of mods) {
    present.set(m.uuid, m);
    /*
     * Guarded like the three indexes beside it, and for a reason this one hits
     * hardest. Normalising strips everything outside a-z0-9, so a title written
     * in Chinese, Japanese, Korean or Cyrillic reduces to the empty string. One
     * submitted order holds 23 such mods: unguarded, all 23 shared a single
     * bucket and the last one written answered for every one of them, so a
     * dependency naming any of them resolved to whichever happened to be last.
     * Unreachable by name is the correct answer when there is no name left to match
     * on, and the uuid path is unaffected.
     */
    const norm = m.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm && !byNormName.has(norm)) byNormName.set(norm, m);
    const folder = (m.folder ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (folder && !byNormFolder.has(folder)) byNormFolder.set(folder, m);
  }

  const dependents = new Map<string, Set<string>>();
  const indegree = new Map<string, number>();
  const reasons = new Map<string, Reason[]>();
  let hardEdges = 0;

  for (const m of mods) {
    indegree.set(m.uuid, 0);
    reasons.set(m.uuid, []);
  }

  const missing = new Map<string, string[]>();
  /** Requirement names the corpus shows most working orders do without. */
  const softRequirements = new Set<string>();
  /** What the corpus saw of each, so a card can cite a count rather than a colour. */
  const absenceOf = new Map<string, { held: number; witnesses: number }>();

  /**
   * Whether a mod that stands in for a requirement is in the list.
   *
   * By uuid, then by the name and folder the masterlist knows it under. A
   * masterlist entry only ever seen in exports that carried no uuids has a
   * synthetic key rather than a real one, so a uuid comparison alone would
   * miss it for every user whose export does carry uuids.
   */
  const standInPresent = (uuid: string): boolean => {
    if (present.has(uuid)) return true;
    const entry = byUuid.get(uuid);
    if (!entry) return false;
    const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    return byNormName.has(key(entry.name))
      || (entry.folder ? byNormFolder.has(key(entry.folder)) : false);
  };

  for (const mod of mods) {
    // Masterlist dependencies supplement whatever the export declared.
    const declared = [
      ...(mod.dependencies ?? []),
      ...(masterlistEntry(mod)?.dependencies ?? []),
    ];

    const linked = new Set<string>();
    for (const dep of declared) {
      const norm = dep.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      /*
       * Five ways to recognise the same mod, because a dependency can name it
       * by any of them and a wrong answer here is the worst thing a critical
       * warning can do: it tells someone a mod is missing while it sits in the
       * list in front of them.
       *
       * The uuid is tried first and is the only exact answer. It fails more
       * often than it should, because a declared uuid is copied by hand into a
       * pak's metadata and goes stale when the dependency is republished.
       *
       * Names fail too. A pak's folder and its published title are separate
       * strings and frequently differ: ImpUI ships as ImpUI_P8_Fork, and Mod
       * Configuration Menu ships in a folder called BG3MCM, so a mod that
       * requires "BG3MCM" matches nothing at all by name. So the folder is
       * tried on both sides, and the masterlist is used as a translation table
       * between the two, in both directions.
       */
      /*
       * A hand-written alias, for the names no string on the mod can match.
       * Mod pages, pak folders and published titles drift apart, and nothing
       * measurable joins "Vlad's Grimoire" to a pak called
       * VFX_Library_VladsGrimoire. Resolved through the masterlist entry it
       * names, so it finds the mod by uuid or by name, whichever the user's
       * export gave us.
       */
      const aliasUuid = aliases[norm];
      const aliased = aliasUuid ? byUuid.get(aliasUuid) : undefined;

      const viaMasterlist = byName.get(norm) ?? byFolder.get(norm) ?? aliased;
      const target =
        (dep.uuid ? present.get(dep.uuid) : undefined) ??
        byNormName.get(norm) ??
        byNormFolder.get(norm) ??
        (viaMasterlist?.uuid ? present.get(viaMasterlist.uuid) : undefined) ??
        (viaMasterlist ? byNormName.get(
          viaMasterlist.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
        ) : undefined) ??
        (viaMasterlist?.folder ? byNormFolder.get(
          viaMasterlist.folder.toLowerCase().replace(/[^a-z0-9]/g, ''),
        ) : undefined);

      if (!target) {
        /*
         * Before reporting it missing, two things can still satisfy it.
         *
         * A stand-in is another mod doing the same job: mods asking for
         * TutorialChestSummoning work with AV Item Shipment Framework, and a
         * player running the second was told they were missing the first.
         * Nothing in either mod's metadata connects them, so the pairing is
         * hand-written.
         */
        const required = viaMasterlist ?? (dep.uuid ? byUuid.get(dep.uuid) : undefined);
        const standIns = required ? satisfiedBy[required.uuid] : undefined;
        if (standIns?.some(standInPresent)) continue;

        /*
         * Once per mod, not once per way it said so. `declared` above is the
         * mod's own dependency list concatenated with the masterlist's record
         * of it, so a mod stating one requirement in both arrives here twice
         * and was counted twice. A user reported it reading "2 mods require
         * Tav's Hairpack" above a list naming the same patch twice.
         */
        const list = missing.get(dep.name) ?? [];
        if (!list.includes(mod.uuid)) list.push(mod.uuid);
        missing.set(dep.name, list);
        /*
         * How firmly it can be called missing. A requirement absent from most
         * of the working orders that declare it is not one a load order is
         * broken without, and saying so in red was the false alarm people
         * reported. Recorded per name, since one name is reported once however
         * many mods asked for it.
         */
        if (required?.oftenAbsent) softRequirements.add(dep.name);
        /* What the corpus actually saw, so the card can cite it rather than
         * only choosing a colour from it. */
        if (required?.absence) absenceOf.set(dep.name, required.absence);
        continue;
      }
      if (target.uuid === mod.uuid || linked.has(target.uuid)) continue;
      linked.add(target.uuid);

      /*
       * "Requires it" and "loads after it" are different claims, and a pak can
       * only make the first. They agree for a library, which has to be parsed
       * before anything reads it, and disagree for a patcher, which reads the
       * mods it patches and so goes last. Where the working orders say a mod
       * is loaded after the things requiring it, the requirement is satisfied
       * without becoming an ordering edge, and the mod keeps the late slot the
       * corpus gives it. Compatibility Framework is the case that found this:
       * pinned to the last divider, then dragged to the front by five mods
       * declaring it.
       */
      /*
       * Looked up by any identity the mod has, not by uuid alone. A thin
       * export gives Compatibility Framework a name key, and this is the one
       * mod the exception exists for: four of its sixty-seven appearances in
       * the corpus arrive without a uuid, and each of those was dragged to the
       * front by the mods declaring it, which is precisely the behaviour the
       * flag is meant to prevent.
       */
      if (masterlistEntry(target)?.loadsAfterDependents) {
        reasons.get(target.uuid)?.push({
          kind: 'dependency',
          text: `${mod.name} requires it, but working orders load it after the mods that need it, so it keeps its later slot.`,
          relatedUuid: mod.uuid,
        });
        continue;
      }

      if (!dependents.has(target.uuid)) dependents.set(target.uuid, new Set());
      dependents.get(target.uuid)!.add(mod.uuid);
      indegree.set(mod.uuid, (indegree.get(mod.uuid) ?? 0) + 1);
      hardEdges++;

      reasons.get(mod.uuid)!.push({
        kind: 'dependency',
        text: `Requires ${target.name}, so it must load after it.`,
        relatedUuid: target.uuid,
      });
    }
  }

  /*
   * Orderings an author published for their own mods.
   *
   * Hard edges, like a declared dependency, and explained as something else
   * entirely. A published sequence says these load in this order; it does not
   * say the later ones need the earlier ones, so nothing here can report a mod
   * as missing.
   *
   * The masterlist only links mods that sit next to each other in a sequence.
   * Dread Overlord reaches Necromancy Reanimated through the Animate Dead
   * add-on, so for a user without the add-on the edge is followed through it,
   * and through any other mod they do not have, until it reaches one they do.
   * A pair the corpus set aside has no edge in the masterlist, so nothing is
   * bridged across it.
   *
   * Both mods in the pair get a line, the earlier one naming what it goes
   * before, so a chain can be followed from either end (issue #219).
   */
  const presentFor = (ref: ModRef) =>
    present.get(ref.uuid) ?? byNormName.get(ref.name.toLowerCase().replace(/[^a-z0-9]/g, ''));

  for (const mod of mods) {
    for (const { target, kind, source } of bridgeSequence(masterlistEntry(mod)?.loadAfter ?? [], presentFor, byUuid)) {
      if (target.uuid === mod.uuid) continue;

      if (!dependents.has(target.uuid)) dependents.set(target.uuid, new Set());
      if (dependents.get(target.uuid)!.has(mod.uuid)) continue;
      dependents.get(target.uuid)!.add(mod.uuid);
      indegree.set(mod.uuid, (indegree.get(mod.uuid) ?? 0) + 1);
      hardEdges++;

      const whose = kind === 'convention' ? 'A published community load order' : "The author's published load order";
      const link = sourceLink(source);
      reasons.get(mod.uuid)!.push({
        kind: 'sequence',
        text: `${whose} puts this after ${target.name}.`,
        relatedUuid: target.uuid,
        ...(link ? { link } : {}),
      });
      reasons.get(target.uuid)!.push({
        kind: 'sequence',
        text: `${whose} puts this before ${mod.name}.`,
        relatedUuid: mod.uuid,
        ...(link ? { link } : {}),
      });
    }
  }

  for (const [depName, wanters] of missing) {
    const soft = softRequirements.has(depName);
    const asks = `${wanters.length} mod${wanters.length > 1 ? 's require' : ' requires'}`;
    /*
     * The count the corpus actually holds, said plainly. A reader can weigh "31 of 33 working orders that use these mods do not have
     * it" and cannot weigh a colour. The number is the evidence the severity
     * was chosen from, so it is stated either way.
     */
    const seen = absenceOf.get(depName);
    const without = seen ? seen.witnesses - seen.held : 0;
    const using = wanters.length === 1 ? 'this mod' : 'these mods';
    const orders = seen
      ? `${seen.witnesses} working order${seen.witnesses === 1 ? '' : 's'} using ${using}`
      : '';
    /*
     * None missing it is the strongest reading available and was the most
     * confusing to write out: "0 do not have it" is the same fact as "every one
     * of them has it" and says it backwards. That case is the one where the red
     * is right, so it should read that way.
     */
    const evidence = !seen || seen.witnesses === 0 ? ''
      : without === 0
        ? (seen.witnesses === 1 ? ` The one working order using ${using} has it.` : ` All ${orders} have it.`)
        : ` Of ${orders}, ${without} ${without === 1 ? 'does' : 'do'} not have it.`;
    issues.push({
      /*
       * Critical means the order is broken without it, which is true of a
       * library and not of a requirement most working orders do without. The
       * second kind was being reported in red alongside the first, and people
       * reasonably read that as the tool being wrong.
       */
      severity: soft ? 'warning' : 'critical',
      kind: 'missing-dependency',
      message: `${asks} "${depName}", which is not in your load order.${evidence}`,
      uuids: wanters,
      /*
       * "Install it" is the wrong first instruction, and it cost somebody an
       * afternoon. VOLO reads an exported load order and nothing else, so all it can say is that
       * the mod is not in the export. A
       * mod manager lists what is installed on disk, which is a different set:
       * a mod sitting there disabled shows as present in the manager and is
       * absent from the export. Issue #168 was one such case: the reporter
       * reinstalled the mod twice and refreshed the manager because the message
       * told them to, none of which could have changed the file they gave us.
       * So the enabling case goes first, because it is the one where the tool
       * and the user disagree while both are looking at something real.
       */
      resolution: soft
        ? `Probably optional, or covered by another mod you already have. Add ${depName} if something these mods add is missing in game.`
        : `Add ${depName} to your load order. A mod manager can list it as installed while it is switched off, and a switched-off mod is not in the order VOLO reads. Otherwise install it, or remove the mods that depend on it.`,
    });
  }

  // Step 3: Kahn's algorithm, ready set ordered by divider then group rank.
  const rankOf = (m: Mod) =>
    rank.get(group.get(m.uuid) ?? DEFAULT_GROUP) ?? Number.MAX_SAFE_INTEGER;

  /*
   * The dividers are the skeleton of the order.
   *
   * Their sequence decides which section a mod lands in, because that taxonomy
   * is a working load order in its own right and it is what players read when
   * they open the list. Inside a section the masterlist decides, falling back
   * to the order the mods arrived in, so nothing moves without a reason.
   *
   * A mod uses the most specific divider known for it: the one it was actually
   * observed under in a submitted order, otherwise the one its group belongs
   * to. A group rank is sortNum, not num: a group mapped to a CATEGORY heading
   * sorts at its Other slot, so a mod known only as "User Interface" cannot
   * outrank ImpUI on its exact slot. Mods with no category at all sit at the
   * end, where the corpus says unplaced mods usually sit.
   */
  const groupDividers = dividers.byGroup as Record<string, { num: number; sortNum?: number } | undefined>;
  const FIRST_DIVIDER = -1;
  const LAST_DIVIDER = 1000;

  const dividerOf = (m: Mod): number => {
    const mine = assigned?.[m.uuid];
    if (mine !== undefined) return mine;
    const entry = byUuid.get(m.uuid)
      ?? byName.get(m.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (entry?.divider !== undefined) return entry.divider;
    const named = guessedDivider.get(m.uuid);
    if (named !== undefined) return named;
    const g = group.get(m.uuid) ?? DEFAULT_GROUP;
    if (g === 'Top of Load Order') return FIRST_DIVIDER;
    if (g === 'Bottom of Load Order' || g === DEFAULT_GROUP) return LAST_DIVIDER;
    const slot = groupDividers[g];
    return slot?.sortNum ?? slot?.num ?? LAST_DIVIDER;
  };

  const before = (a: Mod, b: Mod) =>
    dividerOf(a) - dividerOf(b)
    || rankOf(a) - rankOf(b)
    || a.originalIndex - b.originalIndex;

  const ready = mods.filter(m => (indegree.get(m.uuid) ?? 0) === 0).sort(before);
  const sorted: Mod[] = [];

  while (ready.length) {
    const mod = ready.shift()!;
    sorted.push(mod);

    for (const dependentUuid of dependents.get(mod.uuid) ?? []) {
      const remaining = (indegree.get(dependentUuid) ?? 1) - 1;
      indegree.set(dependentUuid, remaining);
      if (remaining === 0) {
        const dependent = present.get(dependentUuid);
        if (!dependent) continue;
        // Binary insert rather than push and re-sort, to keep the ready set
        // ordered without an O(n log n) sort on every iteration.
        let lo = 0, hi = ready.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (before(ready[mid], dependent) <= 0) lo = mid + 1; else hi = mid;
        }
        ready.splice(lo, 0, dependent);
      }
    }
  }

  // Step 4: anything left unemitted is caught in a loop of ordering rules.
  if (sorted.length < mods.length) {
    const stuck = mods.filter(m => !sorted.includes(m));
    const names = stuck.slice(0, 5).map(m => m.name).join(', ');
    issues.push({
      severity: 'critical',
      kind: 'cycle',
      message:
        `${stuck.length} mods are caught in a loop of ordering rules and cannot be ordered: ` +
        names + (stuck.length > 5 ? `, and ${stuck.length - 5} more` : ''),
      uuids: stuck.map(m => m.uuid),
      resolution:
        'One of these rules is wrong. Expand the rows to see which requirement or ' +
        'published load order each mod follows, then report it so the masterlist can be corrected.',
    });
    // Append them in original order so the user still gets a usable list.
    sorted.push(...stuck.sort((a, b) => a.originalIndex - b.originalIndex));
  }

  // Step 5: record placements and statistics.
  const placements = new Map<string, Placement>();
  let moved = 0;

  sorted.forEach((mod, position) => {
    const g = group.get(mod.uuid) ?? DEFAULT_GROUP;
    const src = groupSource.get(mod.uuid) ?? 'default';
    const conf = confidence.get(mod.uuid);
    const rs = reasons.get(mod.uuid) ?? [];
    const div = dividerOf(mod);
    const name = slotLabel(div) ?? g;
    rs.unshift({
      kind: 'group',
      text:
        g === DEFAULT_GROUP
          ? 'Not yet categorised by anyone, so it sits at the end, where the ' +
            'submitted orders put mods nobody has placed.'
          : src === 'you'
            ? `You put this under "${name}".`
            : src === 'inferred'
              ? `Categorised as "${name}" from where it sits in submitted load orders` +
                (conf ? `, with ${Math.round(conf * 100)} percent of its neighbours agreeing.` : '.')
              : src === 'listing'
                ? `Categorised as "${name}" from its Nexus or mod.io listing, because ` +
                  'no submitted order has placed it yet.'
                : `Categorised as "${name}", which loads in that part of the order.`,
    });
    if (position !== mod.originalIndex) moved++;
    placements.set(mod.uuid, {
      uuid: mod.uuid,
      resolvedUuid: resolvedUuid.get(mod.uuid),
      // The file's own answer first: it is the pak this person installed.
      author: mod.author ?? masterlistEntry(mod)?.author,
      position,
      group: g,
      // Only a real divider, never the sentinels used to pin the ends.
      divider: div === FIRST_DIVIDER || div === LAST_DIVIDER ? undefined : div,
      groupSource: src,
      groupConfidence: conf,
      reasons: rs,
      movedBy: position - mod.originalIndex,
    });
  });

  // The Script Extender is a dll, not a pak, so it can never appear in this
  // list; the one useful thing a sorter can do is say how much of the order
  // depends on it being installed.
  const seMods = sorted.filter(m => {
    if (m.featureFlags?.length) return true;
    const entry = byUuid.get(m.uuid) ??
      byName.get(m.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return Boolean(entry?.usesScriptExtender);
  });
  if (seMods.length) {
    issues.push({
      severity: 'info',
      kind: 'script-extender',
      message:
        `${seMods.length} mod${seMods.length > 1 ? 's' : ''} in this order rel` +
        `${seMods.length > 1 ? 'y' : 'ies'} on the Script Extender, which is ` +
        'installed separately and never appears in a load order.',
      uuids: seMods.map(m => m.uuid),
      resolution:
        'Make sure BG3SE is installed before playing, or these mods will not work.',
    });
  }

  /*
   * Diagnosis of the order as it arrived, not as we left it.
   *
   * The sort silently repairs dependency violations, which hides the single
   * most useful thing we can tell someone: their order had a real problem.
   * Comparing the incoming positions against the dependency edges names it,
   * before they play rather than after they report a failure.
   */
  const incomingPosition = new Map(mods.map(m => [m.uuid, m.originalIndex]));
  const repaired: string[] = [];
  const repairedDetail: string[] = [];
  let repairedPairs = 0;
  for (const mod of mods) {
    const declared = [
      ...(mod.dependencies ?? []),
      ...(masterlistEntry(mod)?.dependencies ?? []),
    ];
    for (const dep of declared) {
      const target = present.get(dep.uuid)
        ?? byNormName.get(dep.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
      if (!target) continue;
      const depWas = incomingPosition.get(target.uuid);
      const modWas = incomingPosition.get(mod.uuid);
      if (depWas === undefined || modWas === undefined || depWas < modWas) continue;
      // The sort leaves these where working orders put them, so nothing moved.
      if (masterlistEntry(target)?.loadsAfterDependents) continue;
      if (!repaired.includes(mod.uuid)) repaired.push(mod.uuid);
      repairedPairs++;
      if (repairedDetail.length < 5) {
        repairedDetail.push(`${mod.name} needs ${target.name}`);
      }
    }
  }
  if (repaired.length) {
    issues.push({
      severity: 'warning',
      kind: 'fixed-dependency',
      message:
        `${repaired.length} mod${repaired.length > 1 ? 's' : ''} in the order you ` +
        `imported loaded before something ${repaired.length > 1 ? 'they' : 'it'} ` +
        `require${repaired.length > 1 ? '' : 's'}. VOLO has moved ${repaired.length > 1 ? 'them' : 'it'}: ` +
        repairedDetail.join(', ') +
        (repairedPairs > repairedDetail.length ? ', and more' : '') + '.',
      uuids: repaired,
      resolution: 'Export the sorted order to apply the fix.',
    });
  }

  /*
   * Curated incompatibilities, which no statistic can express.
   *
   * Everything else here says where a mod usually goes. This says two mods must
   * not both be installed, which no amount of counting co-occurrences can
   * establish, and which no reordering can fix. Matched on UUID or name so a
   * rule can be written without looking a UUID up.
   */
  const byNameLower = new Map(sorted.map(m => [m.name.toLowerCase(), m]));
  const findMod = (ref: string) =>
    present.get(ref) ?? byNameLower.get(ref.toLowerCase());

  for (const rule of masterlist.incompatible ?? []) {
    const found = rule.mods.map(findMod).filter((m): m is Mod => !!m);
    if (found.length < 2) continue;
    issues.push({
      severity: rule.severity ?? 'critical',
      kind: 'incompatible',
      message: `${found.map(m => m.name).join(' and ')} should not be installed together.`,
      uuids: found.map(m => m.uuid),
      resolution: rule.why,
    });
  }

  /*
   * Curated notes on individual mods. Shown because someone wrote them down,
   * not because anything was measured.
   */
  for (const mod of sorted) {
    const entry = byUuid.get(mod.uuid)
      ?? byName.get(mod.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
    for (const note of entry?.messages ?? []) {
      issues.push({
        severity: note.severity,
        kind: 'curated-note',
        message: `${mod.name}: ${note.text}`,
        uuids: [mod.uuid],
      });
    }
  }

  /*
   * Mods the community has only ever run in orders reported as broken. Not
   * proof of fault, and deliberately worded that way, but it is the first
   * place to look when an order misbehaves for no obvious reason.
   *
   * Two separate orders, not one. On a single sighting this fired on 496 mods,
   * of which only 35 had ever been seen this way twice. The rest were mods that
   * happened to sit in one unlucky order, and a warning that points at 496
   * things points at nothing. The corpus also grows a little more broken with
   * every held submission, so a one-sighting bar gets noisier over time while a
   * two-sighting one gets more selective.
   */
  const CAUTION_MIN_BROKEN_ORDERS = 2;
  const neverVerified = sorted.filter(m => {
    const key = m.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const entry = byUuid.get(m.uuid) ?? byName.get(key);
    return entry?.evidence
      && (entry.evidence.brokenInstalls ?? 0) >= CAUTION_MIN_BROKEN_ORDERS
      && entry.evidence.workingInstalls === 0
      // A row of the same name with working installs answers the caution.
      && !verifiedNames.has(key);
  });
  if (neverVerified.length) {
    issues.push({
      severity: 'info',
      kind: 'never-verified',
      message:
        `${neverVerified.length} mod${neverVerified.length > 1 ? 's have' : ' has'} only ` +
        'appeared in load orders people reported as broken, never in one confirmed working.',
      uuids: neverVerified.map(m => m.uuid),
      resolution:
        'Being in a broken order does not make a mod the cause. If this order misbehaves, start here. '
        + `Only mods seen this way in ${CAUTION_MIN_BROKEN_ORDERS} or more separate orders are `
        + 'listed, so one unlucky report does not raise it.',
    });
  }

  const unsortedMods = sorted.filter(m => group.get(m.uuid) === DEFAULT_GROUP);
  if (unsortedMods.length) {
    issues.push({
      severity: 'info',
      kind: 'unsorted',
      message:
        `${unsortedMods.length} mod${unsortedMods.length === 1 ? ' has' : 's have'} ` +
        'no category from any source yet. They keep their order relative to each other, ' +
        'after the mods VOLO could place.',
      uuids: unsortedMods.map(m => m.uuid),
      resolution: 'Know where any of these belong? Tick them below and file them yourself.',
    });
  }

  return {
    mods: sorted,
    placements,
    issues,
    stats: {
      total: mods.length,
      moved,
      knownToMasterlist: known,
      hardEdges,
      unsorted: unsortedMods.length,
    },
  };
}
