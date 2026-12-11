/**
 * Who makes VOLO, why it exists, and how to reach whoever broke it.
 *
 * A tool that asks people to believe "your load order is not uploaded" has to
 * be willing to say who is making that claim. This page is the answer to that,
 * and to the reasonable question of why a stranger's sorting rules should be
 * trusted over your own judgement.
 */

import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { useStore } from '@/lib/store';
import summary from '@/lib/masterlist-summary.json';
import { ENOUGH, ERROR, TARGET } from '@/lib/measured-stats';
import { REPO } from '@/lib/head';

const num = (n: number) => n.toLocaleString('en-GB');

export default function AboutPage() {
  const { masterlist } = useStore();
  const modCount = masterlist?.plugins.length ?? summary.mods;
  const workingOrders = masterlist?.provenance?.working ?? summary.workingOrders;

  /*
   * Published listings across both catalogues, counting a mod on both once.
   * Absent until the catalogues are next crawled, so the paragraph that needs
   * it is dropped rather than rendered around holes.
   */
  const catalogue = summary.catalogue;
  const share = catalogue ? Math.round((100 * modCount) / catalogue.distinct) : null;

  return (
    <div className="p-8 overflow-auto min-h-dvh bg-gradient-to-br from-background via-background to-card">
      <div className="max-w-3xl mx-auto space-y-10">
        <header>
          <h1 className="fluid-h2 ruled">
            About VOLO
          </h1>
          <p className="text-muted-foreground mt-2 font-body">
            Who makes this, why it exists, and where it is weak.
          </p>
        </header>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">Who</h2>
          <p>
            VOLO is built and run by me,{' '}
            <a href={REPO} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
              Moonie
            </a>
            . I'm a software developer, tinkerer, geek, nerd, lover of Dungeons
            and Dragons and avid gamer. I wrote the code, take in submitted
            orders and decide what counts as evidence. The tool is not
            affiliated with Larian Studios, Nexus Mods or mod.io, and nobody
            pays to be placed anywhere in it. All of it is public, so if you
            want to know what it does with your file, you can go and read the
            code that does it.
          </p>
          <p>
            The load order dividers that give the sort its structure are the
            work of{' '}
            <a
              href="https://forums.nexusmods.com/profile/106303673-astralities/"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              Astralities
            </a>
            , who made them for their own playthroughs and gave permission for
            them to be used and adapted here.
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">Why</h2>
          <p>
            I love this game. Baldur's Gate 3 is quite possibly my favourite
            game of all time, but there are only so many times I can play a
            vanilla run and look at the same classes, items, outfits and races.
          </p>
          <p>
            I am a fantasy and RPG nerd, and I put a good number of hours into
            various Bethesda titles, where LOOT was an invaluable part of the
            experience. BG3 had nothing like it when I started building VOLO in
            2025. Load order advice lived in comment sections and pinned posts,
            it contradicted itself, and most of it was somebody's memory of what
            worked once. Meanwhile thousands of people had a working order
            sitting in their mod manager, and nobody was collecting any of it.
          </p>
          <p>
            So VOLO collects it. The rules come from orders people played on.
            Where the evidence runs out, the tool says so and puts the mod at
            the end of your order for you to place.
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">How it is built</h2>
          <p>
            Submitted orders go into a public corpus, {num(summary.orders)} of
            them so far. A script reads them, works out which category each mod
            belongs to, and writes a masterlist of {num(modCount)} mods,{' '}
            {num(summary.placed)} of which land on a known position. The site
            downloads that file and does the sorting in your browser. Nothing
            about your own list is sent anywhere unless you choose to submit it.
          </p>
          <p>
            Astra's load order dividers set the order: 131 numbered slots,
            fifteen of them section headings. VOLO keeps Astra's numbering
            because players already know it, and because it scored better than
            an order learned from the corpus. The corpus decides which slot each
            mod goes in, from where players filed it in their own orders. When
            mods of different categories share a slot, VOLO tallies every pair
            of mods in every submitted order to see which category tends to load
            first, and follows that. Where played orders and advice in comment
            sections disagree, the played orders win.
          </p>
          <p>
            Most requirements are declared by each mod in its own pak and arrive
            with every submitted export. Nexus Mods lists more on each mod's
            page, which covers mods no submitted order has included. Either kind becomes a hard rule
            unless working orders consistently load the pair the other way.
          </p>
          <p>
            Two catalogues sit alongside the corpus: published BG3 mods on
            Nexus Mods, and on mod.io, the platform behind the official in-game
            mod manager. They give a category for a mod no submitted order has
            placed yet, which is weak evidence and is labelled wherever it is
            used.
          </p>
          <p>
            Most of the masterlist is counted by a script. A short hand-written
            rules file and the load orders some mod authors publish sit on top,
            and both are labelled wherever they decide a placement. You can{' '}
            <Link href="/measured" className="underline hover:text-foreground">
              read what happened when I measured it
            </Link>
            .
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">
            Reasons to be sceptical
          </h2>
          {ENOUGH ? (
            <p>
              The corpus is no longer thin. {num(workingOrders)} working orders
              hold the headline agreement figure steady to within half a point,
              so one unusual order can no longer swing it. What limits VOLO now
              is how much of the mod scene it has seen, which is the next
              paragraph.
            </p>
          ) : (
            <p>
              The corpus is small. {num(workingOrders)} working orders is enough
              to see a signal and not much more. The headline agreement figure
              carries about {ERROR} points of uncertainty, so it moves when a
              large order lands, and it takes something like {TARGET} scored
              orders before it settles to within half a point. More submissions
              are what get it there.
            </p>
          )}
          {catalogue && (
            <p>
              VOLO also only has evidence for mods that have turned up in
              somebody's order. Anything else is filed from its Nexus or mod.io
              listing, its author's other mods, or its name when that says
              enough.
              Nexus Mods lists {num(catalogue.nexus)} published BG3 mods and
              mod.io lists {num(catalogue.modio)}, which is about{' '}
              {num(catalogue.distinct)} in the wild once the ones on both
              platforms are counted once. The masterlist holds {num(modCount)}.
              Those two are not counted the same way, because a single listing
              can ship several files, so read it as a rough share: VOLO has met
              somewhere around {share} percent of what is published and has no
              played order for the rest.
            </p>
          )}
          <p>
            {num(summary.uncategorised)} of the mods it does know have no
            category from any source, so they wait at the end of your order.
            Treat the sorted order as a starting point to check. If it puts
            something somewhere you know is wrong, trust what you know, and
            tell me so the masterlist can be fixed.
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">Getting in touch</h2>
          <p>
            If a mod is filed wrongly,{' '}
            <a
              href={`${REPO}/issues/new?template=wrong-placement.yml`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              report the placement
            </a>
            ; the form asks for where it belongs and how you know, and the most
            useful thing you can attach is the order you played on, because
            that adds evidence for every mod in it. Something
            on the site misbehaving is{' '}
            <a
              href={`${REPO}/issues/new?template=bug-report.yml`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              a bug report
            </a>
            , and anything else goes to{' '}
            <a
              href={`${REPO}/issues`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              the issue tracker
            </a>
            .
          </p>
          <p>
            A submitted order is handled by a script. It is checked, added to
            the corpus and the masterlist rebuilt, usually within the hour, and
            the issue closes itself to tell you it landed. If adding it would
            pull the agreement figure down, it waits for me to look at it, and
            the issue says so. Wrong placements and bug reports are read by me,
            which means one person in one timezone, normally the same day and
            sometimes not. If a report cannot be acted on, the reply says why.
          </p>
          <p>
            Privacy has{' '}
            <Link href="/privacy" className="underline hover:text-foreground">
              its own page
            </Link>
            .
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/submit">
              <Button>
                Submit a load order
              </Button>
            </Link>
            <a href={REPO} target="_blank" rel="noreferrer">
              <Button variant="outline">View the source</Button>
            </a>
            <a
              href="https://www.nexusmods.com/baldursgate3/mods/24316"
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline">VOLO on Nexus Mods</Button>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
