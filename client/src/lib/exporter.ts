/**
 * Turns a sorted order back into something BG3 Mod Manager will accept.
 *
 * The round trip matters more than it looks: if the export doesn't import
 * cleanly into BG3MM the whole tool is a toy. `bg3mm` reproduces the exact
 * shape BG3MM's own "export order" writes.
 */

import type { ImportedSection, Mod, Placement, SortResult } from './types';
import dividers from './dividers.json';

export interface ExportOptions {
  /**
   * Put section dividers above each category in the BG3MM export, one per
   * group, and only for groups present in the order.
   *
   * The user's own dividers are used when the imported file had any, because
   * those are paks they demonstrably have installed. Astra's set is the
   * fallback for an order that arrived without dividers, and its paks have to
   * be installed for BG3MM to resolve the entries.
   */
  insertDividers?: boolean;
  /** Section headers the imported file carried, in the order they appeared. */
  sections?: ImportedSection[];
}

/** A divider pak, as it will be written back into an export. */
interface DividerEntry {
  uuid: string;
  name: string;
}

/**
 * Which of the user's own dividers heads which group.
 *
 * A divider's position in the file it arrived in says nothing about where it
 * belongs afterwards, because sorting moves mods between sections. What does
 * carry over is which mods it was heading: those mods land in groups, and the
 * group most of them land in is the one the divider was labelling. So each
 * divider is assigned to that group and written above it.
 *
 * Deciding by where the mods ended up rather than by reading the label means
 * this works for any divider set and for headers somebody typed themselves,
 * neither of which this project can catalogue.
 *
 * A divider whose mods scatter with no majority is dropped. One in the wrong
 * place is worse than one missing, because it mislabels everything under it.
 */
function ownDividersByGroup(
  sections: ImportedSection[],
  mods: Mod[],
  placements: Map<string, Placement>,
): Map<string, DividerEntry> {
  const assigned = new Map<string, DividerEntry>();
  const withPaks = sections.filter((s): s is ImportedSection & DividerEntry => !!s.uuid && !!s.name);
  if (!withPaks.length) return assigned;

  // afterIndex counts the mods parsed before the header, the same value as each
  // mod's originalIndex, so the file's own order can be recovered after the
  // sort.
  const original = [...mods].sort((a, b) => a.originalIndex - b.originalIndex);
  const takenDivider = new Set<string>();

  for (const section of withPaks) {
    const next = sections.find(s => s.afterIndex > section.afterIndex);
    const covered = original.slice(section.afterIndex, next ? next.afterIndex : original.length);

    const tally = new Map<string, number>();
    for (const m of covered) {
      const group = placements.get(m.uuid)?.group;
      if (group) tally.set(group, (tally.get(group) ?? 0) + 1);
    }
    if (!tally.size) continue;

    let best = '';
    let bestCount = 0;
    for (const [group, count] of tally) {
      if (count > bestCount) { best = group; bestCount = count; }
    }
    // A plain majority, so a divider only heads a group its mods actually went
    // to rather than one they merely outnumbered three ways.
    if (bestCount * 2 <= covered.length) continue;
    if (assigned.has(best) || takenDivider.has(section.uuid)) continue;

    assigned.set(best, { uuid: section.uuid, name: section.name });
    takenDivider.add(section.uuid);
  }
  return assigned;
}

export type ExportFormat = 'bg3mm' | 'modsettings' | 'json' | 'csv' | 'txt' | 'markdown';

export const EXPORT_FORMATS: { id: ExportFormat; label: string; hint: string; ext: string }[] = [
  { id: 'bg3mm', label: 'BG3 Mod Manager', hint: 'Import straight back into BG3MM', ext: 'json' },
  { id: 'modsettings', label: 'Game modsettings.lsx', hint: "Replace the game's own load order file", ext: 'lsx' },
  { id: 'json', label: 'JSON (full)', hint: 'Everything VOLO knows, for tools', ext: 'json' },
  { id: 'csv', label: 'CSV', hint: 'Spreadsheets', ext: 'csv' },
  { id: 'txt', label: 'Plain text', hint: 'Readable list', ext: 'txt' },
  { id: 'markdown', label: 'Markdown', hint: 'Paste into Reddit or Discord', ext: 'md' },
];

/**
 * The base-game modules every Patch 8 modsettings.lsx lists before the mods.
 * Values taken verbatim from a real Patch 8 file; the game requires them and
 * they never appear in VOLO's mod list because the parser strips them.
 */
const ENGINE_PREAMBLE = [
  { folder: 'GustavDev', name: 'GustavDev', uuid: '28ac9ce2-2aba-8cda-b3b5-6e922f71b6b8', version64: '145242591228395316' },
  { folder: 'GustavX', name: 'GustavX', uuid: 'cb555efe-2d9e-131f-8195-a89329d218ea', version64: '145241946983300916' },
  { folder: 'HonourX', name: 'HonourX', uuid: '767d0062-d82c-279c-e16b-dfee7fe94cdd', version64: '36028797026107188' },
];

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const escapeCsv = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * What inserting dividers will actually produce, so the page can say so
 * rather than promising something the file will not contain.
 *
 * Every pak the order arrived with goes back. Most head the category their
 * mods went to. A personal one like "The Bone Zone" heads mods that scatter
 * across several groups once sorted, and that one stays above the first mod
 * it was heading instead, because a pak missing from the export is a pak
 * BG3MM lists as disabled on re-import.
 */
export function dividerPlan(result: SortResult, sections: ImportedSection[] = []) {
  const carried = sections.filter(s => s.uuid && s.name).length;
  const planned = plannedDividers(result.mods, result.placements, sections);
  return {
    /** Dividers the imported file carried as real paks. */
    carried,
    /** How many dividers the export will contain. Every carried one, or Astra's set. */
    placeable: planned.length,
    /** How many of the user's own head the category their mods went to. */
    byCategory: planned.filter(d => d.how === 'category').length,
    source: carried ? ('yours' as const) : ('astra' as const),
  };
}

/**
 * The dividers an export will insert, in the order they will appear.
 *
 * One function rather than a count here and the real decision in the writer.
 * They had drifted: the page promised eighteen headings while the file was
 * about to carry seventy, and a number the user is shown has to be produced by
 * the thing it describes.
 */
function plannedDividers(
  mods: Mod[],
  placements: Map<string, Placement>,
  sections: ImportedSection[],
): { before: string; uuid: string; name: string; how: 'category' | 'kept' }[] {
  const own = ownDividersByGroup(sections, mods, placements);
  const numbered = dividers.all as { num: number; uuid: string; name: string }[];

  // Every divider uuid the imported file actually carried.
  //
  // Owning one divider used to suppress the numbered set entirely, on the
  // reasoning that BG3MM can only resolve paks the user has. That is right
  // about the risk and wrong about the test. A group holds at most one divider,
  // and this set has 131 against roughly thirty groups, so a user who imported
  // all 131 got eighteen back: the finer headings, which are the reason to
  // install the set at all, were the ones dropped.
  //
  // The test is whether they have that exact pak, and the import says so. Our dividers carry the same uuids as the set they are based on,
  // differing only in their labels, so anyone running either resolves all of
  // them. Someone using a different set matches none of these uuids and keeps the per-
  // group behaviour, which their set can resolve.
  const imported = new Map(
    sections.filter(s => s.uuid).map(s => [String(s.uuid).toLowerCase(), s.name]),
  );

  const used = new Set<string>();
  const planned: { before: string; uuid: string; name: string; how: 'category' | 'kept' }[] = [];

  for (const m of mods) {
    const placement = placements.get(m.uuid);
    const exact = placement?.divider !== undefined
      ? numbered.find(d => d.num === placement.divider)
      : undefined;
    const theirs = exact && imported.has(exact.uuid.toLowerCase()) ? exact : undefined;
    const mine = placement?.group ? own.get(placement.group) : undefined;
    // Astra's set stands in only for an order that carried no divider paks.
    // Ours share Astra's uuids, so an exact match above already covers both,
    // and any other set is the user's even when none of it heads a category.
    const fallback = imported.size ? undefined : (exact ?? (placement?.group
      ? (dividers.byGroup as Record<string, { uuid: string; name: string } | undefined>)[placement.group]
      : undefined));

    // The precise heading beats the group's, because "Skillset / Spells" says
    // more than "Spells".
    const divider = theirs ?? mine ?? fallback;
    if (!divider || used.has(divider.uuid)) continue;
    used.add(divider.uuid);
    planned.push({
      before: m.uuid,
      uuid: divider.uuid,
      // Their label for a pak they installed. The uuid is what BG3MM resolves,
      // so the name is only what a person reads, and it should be the one they
      // will see in their manager rather than ours for the same pak.
      name: imported.get(divider.uuid.toLowerCase()) ?? divider.name,
      how: 'category',
    });
  }

  /*
   * Whatever is left of the user's own paks goes back too, above the first
   * mod it was heading in the file it arrived in. These used to be dropped
   * on the reasoning that a divider in the wrong place mislabels everything
   * under it. True, and the cost of dropping one is worse: BG3MM shows every
   * pak missing from an imported order as disabled, so a person with a
   * hundred dividers re-imported VOLO's export and found half their list
   * switched off. The export has to contain everything they gave it.
   */
  const outputIndex = new Map(mods.map((m, i) => [m.uuid, i]));
  for (const section of sections) {
    if (!section.uuid || !section.name || used.has(section.uuid)) continue;
    used.add(section.uuid);
    const next = sections.find(s => s.afterIndex > section.afterIndex);
    const end = next ? next.afterIndex : Infinity;
    // The mod it headed that now comes first in the sorted order, so the
    // divider lands where a reader meets its section, not where the file had it.
    const headed = mods
      .filter(m => m.originalIndex >= section.afterIndex && m.originalIndex < end)
      .sort((a, b) => outputIndex.get(a.uuid)! - outputIndex.get(b.uuid)!)[0];
    planned.push({ before: headed?.uuid ?? '', uuid: section.uuid, name: section.name, how: 'kept' });
  }
  return planned;
}

export function exportOrder(result: SortResult, format: ExportFormat, options: ExportOptions = {}): string {
  const { mods, placements } = result;

  // Prefer the mod's own UUID; fall back to one the masterlist recovered for
  // imports that arrived without UUIDs. Synthetic name: keys never leak out.
  const realUuid = (m: Mod): string => {
    if (!m.uuid.startsWith('name:')) return m.uuid;
    return placements.get(m.uuid)?.resolvedUuid ?? '';
  };

  switch (format) {
    case 'bg3mm': {
      const entries: { UUID: string; Name: string }[] = [];
      // The same plan the page reported, rather than a second copy of the
      // decision that can disagree with it.
      const plan = options.insertDividers
        ? plannedDividers(mods, placements, options.sections ?? [])
        : [];
      // Several of the user's own dividers can sit above one mod, when the
      // sections they headed emptied into it; all of them are written.
      const above = new Map<string, typeof plan>();
      for (const d of plan) {
        if (!above.has(d.before)) above.set(d.before, []);
        above.get(d.before)!.push(d);
      }

      for (const m of mods) {
        for (const divider of above.get(m.uuid) ?? []) entries.push({ UUID: divider.uuid, Name: divider.name });
        entries.push({ UUID: realUuid(m), Name: m.name });
      }
      // A divider that headed nothing still in the list, an empty trailing
      // section, goes last rather than nowhere.
      for (const divider of above.get('') ?? []) entries.push({ UUID: divider.uuid, Name: divider.name });
      return JSON.stringify({ Order: entries }, null, 2);
    }

    case 'modsettings': {
      // Mirrors the structure the game writes, attribute order included.
      // Mods without a UUID cannot be represented and are left out; the UI
      // counts them so the user is not surprised.
      const shortDesc = (e: {
        folder: string; name: string; uuid: string;
        md5?: string; publishHandle?: string; version64?: string;
      }) => [
        '            <node id="ModuleShortDesc">',
        `              <attribute id="Folder" type="LSString" value="${escapeXml(e.folder)}" />`,
        `              <attribute id="MD5" type="LSString" value="${escapeXml(e.md5 ?? '')}" />`,
        `              <attribute id="Name" type="LSString" value="${escapeXml(e.name)}" />`,
        `              <attribute id="PublishHandle" type="uint64" value="${e.publishHandle ?? '0'}" />`,
        `              <attribute id="UUID" type="guid" value="${e.uuid}" />`,
        `              <attribute id="Version64" type="int64" value="${e.version64 ?? '36028797018963968'}" />`,
        '            </node>',
      ].join('\n');

      const nodes = ENGINE_PREAMBLE.map(shortDesc);
      for (const m of mods) {
        const uuid = realUuid(m);
        if (!uuid) continue;
        nodes.push(shortDesc({
          folder: m.folder ?? m.name,
          name: m.name,
          uuid,
          md5: m.md5,
          publishHandle: m.publishHandle,
          version64: m.version64,
        }));
      }

      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<save>',
        '  <version major="4" minor="7" revision="1" build="3" />',
        '  <region id="ModuleSettings">',
        '    <node id="root">',
        '      <children>',
        '        <node id="Mods">',
        '          <children>',
        ...nodes,
        '          </children>',
        '        </node>',
        '      </children>',
        '    </node>',
        '  </region>',
        '</save>',
        '',
      ].join('\n');
    }

    case 'json':
      return JSON.stringify(
        {
          generator: 'VOLO',
          generated: new Date().toISOString(),
          // Plain-language stats. "Ordering rules" are the load-before constraints
          // enforced between mods the user has: declared requirements and
          // orders authors published for their own mods.
          stats: {
            mods: result.stats.total,
            movedBySort: result.stats.moved,
            knownToMasterlist: result.stats.knownToMasterlist,
            orderingRulesApplied: result.stats.hardEdges,
            notYetCategorised: result.stats.unsorted,
          },
          mods: mods.map((m, i) => ({
            index: i,
            uuid: realUuid(m),
            name: m.name,
            author: m.author ?? placements.get(m.uuid)?.author,
            version: m.version,
            group: placements.get(m.uuid)?.group,
          })),
        },
        null, 2,
      );

    case 'csv': {
      const rows = [['Index', 'Name', 'UUID', 'Group', 'Author', 'Version']];
      mods.forEach((m, i) => rows.push([
        String(i), m.name, realUuid(m),
        placements.get(m.uuid)?.group ?? '',
        m.author ?? placements.get(m.uuid)?.author ?? '', m.version ?? '',
      ]));
      return rows.map(r => r.map(escapeCsv).join(',')).join('\n');
    }

    case 'txt':
      return mods.map((m, i) => `${String(i + 1).padStart(3)}. ${m.name}`).join('\n');

    case 'markdown': {
      const lines = [
        '# Load order',
        '',
        `${mods.length} mods, sorted by [VOLO](https://volobg3.com).`,
        '',
      ];
      let group = '';
      mods.forEach(m => {
        const g = placements.get(m.uuid)?.group ?? 'unsorted';
        if (g !== group) { group = g; lines.push('', `### ${g}`, ''); }
        const who = m.author ?? placements.get(m.uuid)?.author;
        lines.push(`- ${m.name}${who ? `, ${who}` : ''}`);
      });
      return lines.join('\n');
    }
  }
}

export function download(content: string, filename: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
