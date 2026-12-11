/**
 * Browse the community masterlist and what is known about each mod.
 *
 * The category filters run in load order, which is information in itself, so the
 * order is labelled; unlabelled they look like an arbitrary set of chips. They collapse below the small breakpoint, where
 * thirty-one of them would fill the viewport before a single mod appeared.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Database, Search, GitPullRequest } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useStore } from '@/lib/store';

const PAGE_SIZE = 60;

export default function MasterlistPage() {
  const { masterlist, masterlistError, requestMasterlist } = useStore();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // This page is the list, so it asks for it directly. Everywhere else the
  // download starts when an order arrives to be sorted.
  useEffect(() => { requestMasterlist(); }, [requestMasterlist]);

  const filtered = useMemo(() => {
    if (!masterlist) return [];
    const q = query.trim().toLowerCase();
    return masterlist.plugins.filter(p => {
      if (group !== 'all' && p.group !== group) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.author?.toLowerCase().includes(q);
    });
  }, [masterlist, query, group]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of masterlist?.plugins ?? []) map.set(p.group, (map.get(p.group) ?? 0) + 1);
    return map;
  }, [masterlist]);

  return (
    <div className="p-8 overflow-auto min-h-dvh bg-gradient-to-br from-background via-background to-card">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="fluid-h2 ruled">
              Community masterlist
            </h1>
            <p className="text-muted-foreground mt-2 font-body">
              {masterlist
                ? `${masterlist.plugins.length.toLocaleString()} mods, v${masterlist.version}` +
                  (masterlist.gamePatch ? `, calibrated against BG3 ${masterlist.gamePatch}` : '')
                : 'Loading'}
            </p>
          </div>
          <Link href="/submit">
            <Button variant="outline">
              <GitPullRequest className="mr-2 h-4 w-4" aria-hidden="true" />
              Submit a load order
            </Button>
          </Link>
        </header>

        {masterlistError && (
          <Alert variant="destructive">
            <AlertDescription>{masterlistError}</AlertDescription>
          </Alert>
        )}

        <Alert className="border-primary/30 bg-primary/5">
          <Database className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="font-body">
            Built from load orders the community sent in. Where nobody has placed
            a mod yet, it is filed from its Nexus or mod.io listing, its author's
            other mods or its name, and rows marked{' '}
            <span className="mx-1 text-xs uppercase tracking-wider">listing</span> or{' '}
            <span className="mx-1 text-xs uppercase tracking-wider">guessed</span> say so.
            Mods in <Badge variant="outline" className="mx-1">unsorted</Badge> had
            nothing to go on. If you know where one belongs,{' '}
            <a
              href="https://github.com/Moonie8t7/VOLO/issues/new?template=wrong-placement.yml"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              report it
            </a>
            , and a link to where the author says so helps most.
          </AlertDescription>
        </Alert>

        <Card className="border-ornate shadow-bg3">
          <CardHeader className="space-y-4">
            <CardTitle className="font-display">Browse</CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                value={query}
                onChange={e => { setQuery(e.target.value); setLimit(PAGE_SIZE); }}
                placeholder="Search by mod name or author"
                aria-label="Search the masterlist by mod name or author"
                type="search"
                name="masterlistSearch"
                spellCheck={false}
                className="pl-9"
              />
            </div>
            {/*
              Open on a wide screen, collapsed on a narrow one, decided by CSS
              rather than by reading the window width during render. The old
              version measured once and never again, so a resize left it wrong,
              and it disagreed with itself between the prerendered HTML and the
              browser. The toggle is only reachable below the breakpoint, where
              thirty-one chips would otherwise fill the screen before a single
              mod appeared.
            */}
            <button
              type="button"
              onClick={() => setFiltersOpen(open => !open)}
              aria-expanded={filtersOpen}
              aria-controls="category-filters"
              className="sm:hidden cursor-pointer text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground mb-3 text-left"
            >
              Filter by category, listed in load order
            </button>
            <p className="hidden sm:block text-xs uppercase tracking-wider text-muted-foreground mb-3">
              Filter by category, listed in load order
            </p>
            <div
              id="category-filters"
              className={`${filtersOpen ? 'flex' : 'hidden'} sm:flex flex-wrap gap-2`}
            >
              <GroupChip
                label="all" count={masterlist?.plugins.length ?? 0}
                active={group === 'all'}
                onClick={() => { setGroup('all'); setLimit(PAGE_SIZE); }}
              />
              {masterlist?.groups.map(g => (
                <GroupChip
                  key={g.name} label={g.name} count={counts.get(g.name) ?? 0}
                  active={group === g.name}
                  onClick={() => { setGroup(g.name); setLimit(PAGE_SIZE); }}
                />
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {/* Keyed on the list itself rather than on the loading flag. This
                page is prerendered, where no effect has run and so nothing is
                loading yet, and the flag alone had the build-time HTML telling
                search engines that nothing matches the search. */}
            {!masterlist && !masterlistError && (
              <p className="py-8 text-center text-muted-foreground font-body">Loading masterlist</p>
            )}

            {masterlist && !filtered.length && (
              <p className="py-8 text-center text-muted-foreground font-body">
                Nothing matches that search.
              </p>
            )}

            <ul className="divide-y divide-border/50">
              {filtered.slice(0, limit).map(p => (
                <li key={p.uuid} className="py-3 flex items-center gap-4">
                  <span className="flex-1 min-w-0">
                    <span className="block truncate font-medium font-body">{p.name}</span>
                    {p.author && (
                      <span className="block truncate text-xs text-muted-foreground">{p.author}</span>
                    )}
                  </span>
                  {p.evidence?.source === 'inferred' && p.evidence.confidence && (
                    <span
                      className="text-xs text-muted-foreground shrink-0"
                      title={`${Math.round(p.evidence.confidence * 100)} percent of its neighbours in submitted orders sit in this group.`}
                    >
                      inferred, {Math.round(p.evidence.confidence * 100)}%
                    </span>
                  )}
                  {p.evidence?.source === 'curated' && (
                    <span
                      className="text-xs text-muted-foreground shrink-0"
                      title="Placed by a hand-written maintainer rule."
                    >
                      curated
                    </span>
                  )}
                  {p.evidence?.source === 'name-pattern' && (
                    <span
                      className="text-xs text-muted-foreground shrink-0"
                      title="Guessed from the mod name. Nobody has placed this one yet."
                    >
                      guessed
                    </span>
                  )}
                  {p.evidence?.source === 'external-category' && (
                    <span
                      className="text-xs text-muted-foreground shrink-0"
                      title="Category taken from the mod's own Nexus or mod.io listing, not from a played order."
                    >
                      listing
                    </span>
                  )}
                  {/*
                    * Orders confirmed working, not orders seen. The raw count
                    * included orders nobody ever said worked and orders VOLO
                    * itself sorted, so a mod could show "seen in 3" beside a
                    * caution saying it had never been in a working order. Both statements were true and together they looked like a contradiction. The rest of the count is still here, in the
                    * one place where a reader is asking about this mod.
                    */}
                  {p.evidence && p.evidence.installs > 1 && (
                    <span
                      className="text-xs text-muted-foreground shrink-0"
                      title={[
                        `Seen in ${p.evidence.installs} submitted orders.`,
                        ` ${p.evidence.workingInstalls ?? 0} confirmed working`,
                        `, ${p.evidence.brokenInstalls ?? 0} reported broken`,
                        p.evidence.voloSortedInstalls
                          ? `, ${p.evidence.voloSortedInstalls} sorted by VOLO, whose sequence is not counted as evidence`
                          : '',
                        '.',
                      ].join('')}
                    >
                      {(p.evidence.workingInstalls ?? 0) > 0
                        ? `working in ${p.evidence.workingInstalls}`
                        : `seen in ${p.evidence.installs}, none confirmed working`}
                    </span>
                  )}
                  <Badge
                    variant={p.group === 'unsorted' ? 'outline' : 'secondary'}
                    className="text-xs shrink-0"
                  >
                    {p.group}
                  </Badge>
                </li>
              ))}
            </ul>

            {filtered.length > limit && (
              <Button
                variant="ghost"
                className="w-full mt-4"
                onClick={() => setLimit(l => l + PAGE_SIZE)}
              >
                Show more ({(filtered.length - limit).toLocaleString()} remaining)
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function GroupChip({
  label, count, active, onClick,
}: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`border px-3 py-1 text-xs transition-colors ${
        active
          ? 'border-primary bg-primary/15 text-foreground'
          : 'border-border text-muted-foreground hover:border-primary/50'
      }`}
    >
      {label} <span className="opacity-60">{count.toLocaleString()}</span>
    </button>
  );
}
