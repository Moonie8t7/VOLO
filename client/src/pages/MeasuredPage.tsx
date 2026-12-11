/**
 * What was measured, including the things that failed.
 *
 * The numbers behind the sort are the one thing VOLO has that no other page
 * about BG3 load order advice has, and until now they lived in the repository
 * where nobody looking for them would find them.
 */

import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import summary from '@/lib/masterlist-summary.json';
import {
  BELOW_CHANCE,
  ERROR,
  EVALUATED,
  HELD_OUT,
  LARGEST,
  OPTIMISM,
  ORDERS,
  RANDOM,
  SELF_SORTED,
  SMALLEST,
  TARGET,
  WEIGHTED,
  byLift,
  byRecency,
  type MeasuredOrder,
} from '@/lib/measured-stats';
import { countWord, countWordCap } from '@/lib/words';

/**
 * Orders in the corpus that never reach the score, beyond the ones VOLO sorted
 * itself: the same export submitted twice under two names weighs double in a
 * mean, so the evaluation keeps one copy. Derived by subtraction so the three
 * counts on this page cannot disagree with each other.
 */
const DUPLICATES = summary.workingOrders - SELF_SORTED - EVALUATED;

const RECENT = byRecency.slice(0, 10);
const BEST = byLift.slice(0, 5);

/**
 * One table shape for all three views of the same measurement, so the reader
 * learns the columns once. Gain is the column that matters: agreement alone
 * flatters an order whose random baseline is already 55.
 */
function OrderTable({ rows, caption }: { rows: MeasuredOrder[]; caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border/60 text-left text-muted-foreground">
            <th scope="col" className="py-2 pr-4 font-medium">Order</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Mods</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">VOLO</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Random</th>
            <th scope="col" className="py-2 text-right font-medium">Gain</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(o => (
            <tr key={o.name} className="border-b border-border/30">
              <td className="py-2 pr-4">{o.name}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{o.mods}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{o.held.toFixed(1)}</td>
              <td className="py-2 pr-4 text-right tabular-nums text-muted-foreground">
                {o.random.toFixed(1)}
              </td>
              <td className="py-2 text-right tabular-nums">
                {(o.held - o.random).toFixed(1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MeasuredPage() {
  return (
    <div className="p-8 overflow-auto min-h-dvh bg-gradient-to-br from-background via-background to-card">
      <div className="max-w-3xl mx-auto space-y-10">
        <header>
          <h1 className="fluid-h2 ruled">
            How well does VOLO sort?
          </h1>
          <p className="text-muted-foreground mt-2 font-body">
            The measurements behind the tool, including the ideas that made it worse.
          </p>
        </header>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">The test</h2>
          <p>
            Take a load order somebody played on and enjoyed. Rebuild the
            masterlist from scratch with that order left out, so the tool has
            never seen it. Sort the mods and count how many pairs come out in
            the same relative order as the one the player used. Shuffle
            the same list at random for comparison.
          </p>
          <p>
            Score it against orders it learned from instead and VOLO looks about{' '}
            {OPTIMISM} points better than it is, because it is being asked to
            recall an answer it has already read.
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">The result</h2>
          <p>
            Across {countWord(EVALUATED)} working orders, VOLO agrees with the player{' '}
            <strong>{HELD_OUT} percent</strong> of the time, against{' '}
            <strong>{RANDOM} percent</strong> for a random shuffle.
          </p>
          <p>
            The corpus holds {summary.workingOrders} working orders and{' '}
            {countWord(EVALUATED)} are scored here. {countWordCap(SELF_SORTED)} were
            sorted by VOLO, and scoring those would only show that the sort
            gives the same answer twice.
            {DUPLICATES > 0
              ? DUPLICATES === 1
                ? ' One more is left out as a copy of another file or as too short to score (under 20 mods).'
                : ` ${countWordCap(DUPLICATES)} more are left out as copies of other files or as too short to score (under 20 mods).`
              : ''}
          </p>
          <p>
            The average treats every order equally, so a {SMALLEST}-mod list
            counts as much as a {LARGEST.toLocaleString('en-GB')}-mod one.
            Weighted by the number of
            mods, which is closer to what someone with a real load order
            experiences, it comes out at {WEIGHTED} percent.
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">Where it helped most</h2>
          <p>
            The five orders VOLO reconstructed best, by how far it beat a random
            shuffle of the same list. This is the good end of the range and
            nothing more: the average above also carries{' '}
            {BELOW_CHANCE === 1 ? 'one order' : `${countWord(BELOW_CHANCE)} orders`} where
            the sort did no better than chance at all.
          </p>
          <OrderTable rows={BEST} caption="The five orders with the largest gain over a random shuffle" />
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">The ten most recent</h2>
          <p>
            Newest submissions first, which is the part of the corpus that has
            had the least chance to influence the rules it is being scored
            against.
          </p>
          <OrderTable rows={RECENT} caption="Held-out agreement for the ten most recently submitted orders" />
          <details className="pt-2">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
              All {EVALUATED} scored orders
            </summary>
            <div className="pt-4">
              <OrderTable
                rows={[...ORDERS].sort((a, b) => b.mods - a.mods)}
                caption="Held-out agreement per submitted load order, largest first"
              />
            </div>
          </details>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">
            Things that sounded sensible and were not
          </h2>
          <p>
            Most of what was tried made the sort worse, and it is listed here so
            nobody tries it again. Each figure below is
            against the baseline of its own run, from an older scoring pass, so
            the pairs compare with each other and not with the headline above;
            where only a cost in points is given, that cost is against the same
            run it was measured in.
          </p>
          <dl className="space-y-4">
            <div>
              <dt className="font-subheader">Keeping unknown mods where you had them</dt>
              <dd className="text-muted-foreground">
                Instead of sending an unplaced mod to the end, give it the position of the
                last known mod above it in your own order. Scored 61.8 against
                63.6. Mods nobody has categorised really do pile up at the end of
                real load orders, so a mod nothing can place still goes there.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Adopting the divider order wholesale</dt>
              <dd className="text-muted-foreground">
                Throwing out the learned sequence and using the community
                divider numbering for everything scored 60.4 against 63.6. A
                milder form was adopted later anyway, for the reasons under Why
                the score is not the goal. The numbering decides the order, and
                the learned sequence only settles mods that share a slot. Later
                scoring passes favoured the numbering as well, 74.7 to 74.2.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Reading categories out of divider names</dt>
              <dd className="text-muted-foreground">
                The divider set names a hundred things the categories do not, so
                using those labels to place otherwise unreachable mods looked
                free. It placed 67 mods and cost 0.7 points.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Trusting the mod's own listing</dt>
              <dd className="text-muted-foreground">
                Using the Nexus or mod.io category for mods the community has
                never placed cost 0.6 points, and it was rejected on that basis.
                Then it was adopted anyway. The measurement was answering the
                wrong question, as Why the score is not the goal explains.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">A numbered category scheme, Dewey style</dt>
              <dd className="text-muted-foreground">
                Hundreds for broad families and tens inside them, with the
                families put in the order players use. Against the divider slots
                VOLO sorts by, it scored 74.4 to their 76.2 on the same 20.5
                million pairs. It was scored on every submitted order for seven
                weeks before it turned out to have been compared with the wrong
                part of VOLO.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Splitting Gameplay, Visuals and Bug Fixes</dt>
              <dd className="text-muted-foreground">
                Each holds mods that load early and mods that load late, so
                splitting them looked like an easy win. The divider slots already
                split them, and more accurately: inside Gameplay the slots are
                right 61 percent of the time and the split 55.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Reordering the dividers from the data</dt>
              <dd className="text-muted-foreground">
                The same dividers, put in the order players use them.
                Tested on half the orders and scored on the other half, ten
                times over, the divider set's own numbering scored 74.7 and the
                learned order 74.2.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Forcing pairs the players agree on</dt>
              <dd className="text-muted-foreground">
                Where five or more players ran two mods and four in five loaded
                them one way round, the sort forced that order. That found 21,774
                pairs, and the score fell from 74.3 to 71.8, because each forced
                pair drags a mod away from everything around it. Players agree on
                most pairs, but those agreements contradict each other often
                enough that no single order can follow all of them.
              </dd>
            </div>
            <div>
              <dt className="font-subheader">Moving mods to where players put them</dt>
              <dd className="text-muted-foreground">
                Giving a mod the divider that matches where most players load it,
                or blending its own position with its divider's. Every version
                scored between 73.5 and 75.2, against 76.3 for leaving the
                dividers alone.
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">
            Why the score is not the goal
          </h2>
          <p>
            The test scores VOLO against orders that already work. That rewards
            doing nothing: leave every mod exactly where the player put
            it and you score perfectly, while sorting nothing at all. Any real
            change costs points before it earns them back.
          </p>
          <p>
            A mod dumped at the end because the tool knows nothing about it also
            scores well, because unplaced mods cluster at the end of real orders
            anyway. That is a fact about the corpus, and it says nothing about
            whether the sort helps you.
          </p>
          <p>
            So when the community divider structure was adopted, the score fell
            from 60.3 to 57.5 and it was adopted regardless. Mods on a known
            position went from 967 of 3,008 to 2,662, and mods with no category
            at all fell from 650 to 338. The exported order gained headings a
            player can read. That was judged worth more than three points on a
            metric fitted to nine files.
          </p>
        </section>

        <section className="space-y-4 font-body leading-relaxed">
          <h2 className="fluid-h3 ruled">The limits</h2>
          <p>
            {countWordCap(EVALUATED)} scored orders is a small corpus, and it
            limits how sure any figure here can be. The
            headline carries about {ERROR} points of uncertainty on that
            sample, and it would take something like {TARGET} scored orders to
            bring that under half a point.
          </p>
          <p>
            Orders sent through this site arrive with no name, which is
            deliberate but costs something here. There is no way to know how many
            different people are behind them, so what reads as {EVALUATED} independent opinions
            may be fewer.
          </p>
          <p>
            The automated tests parse VOLO's own output with VOLO's own parser,
            which only proves the tool is consistent with itself. Exported
            orders have been loaded in Baldur's Gate 3 by hand and worked, and
            that check is a person's, since the test suite cannot run the game.
          </p>
          <p>
            If you have played on an order, submitting it moves these numbers
            more than any change to the code would.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/submit">
              <Button>
                Submit a load order
              </Button>
            </Link>
            <a
              href="https://github.com/Moonie8t7/VOLO/blob/main/docs/decisions.md"
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline">Read the full record</Button>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
