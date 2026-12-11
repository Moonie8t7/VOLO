/**
 * Import: reads a load order file into the session.
 *
 * The file is read from disk into this page; nothing is uploaded. Persisting
 * the result across visits is opt-in.
 */

import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useDropzone } from 'react-dropzone';
import { Upload, FileJson, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useStore } from '@/lib/store';
import { parseLoadOrder } from '@/lib/parser';
import type { ParseResult } from '@/lib/types';

/** Source name for a pasted order, shown where a file name would be. */
const PASTED = 'pasted list';

export default function ImportPage() {
  const [, navigate] = useLocation();
  const { importParsed, mods, remember, setRemember, requestMasterlist } = useStore();
  const [pasted, setPasted] = useState('');
  const [preview, setPreview] = useState<{ parsed: ParseResult; name: string } | null>(null);

  // Start the download while the file is still being chosen. Waiting for the
  // import itself would stall the sort behind a megabyte the user could have
  // been fetching all along.
  useEffect(() => { requestMasterlist(); }, [requestMasterlist]);

  const ingest = useCallback((content: string, name: string) => {
    const parsed = parseLoadOrder(content, name);
    setPreview({ parsed, name });
    if (parsed.mods.length) importParsed(parsed, name);
  }, [importParsed]);

  const onDrop = useCallback((files: File[]) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => ingest(String(reader.result ?? ''), file.name);
    reader.onerror = () =>
      setPreview({
        name: file.name,
        parsed: {
          mods: [], sections: [], format: 'unknown', warnings: [],
          errors: ['Could not read that file.'],
        },
      });
    reader.readAsText(file);
  }, [ingest]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      'application/json': ['.json'],
      'text/plain': ['.txt'],
      'text/csv': ['.csv', '.tsv'],
      'application/xml': ['.lsx'],
      'text/xml': ['.lsx'],
    },
  });

  const parsed = preview?.parsed;

  return (
    <div className="p-8 overflow-auto bg-gradient-to-br from-background via-background to-card min-h-dvh">
      <div className="max-w-4xl mx-auto space-y-8">
        <header>
          <h1 className="fluid-h2 ruled">Import your load order</h1>
          <p className="text-muted-foreground mt-2 font-body">
            Drop in a BG3 Mod Manager export, or the game's own modsettings.lsx.
          </p>
        </header>

        {/* A standing note, not an event, so it must not be announced as an alert. */}
        <Alert role="note" className="border-primary/30 bg-primary/5">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="font-body">
            VOLO's code runs in your browser. Opening a file here reads it from
            your disk into this page, and nothing about it leaves your machine.
            The only thing on the site that sends your list anywhere is the
            button on the Submit page.
          </AlertDescription>
        </Alert>

        <Card className="border-ornate shadow-bg3">
          <CardContent className="pt-6">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
                isDragActive ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'
              }`}
            >
              <input {...getInputProps({ name: 'loadOrderFile', 'aria-label': 'Load order file' })} />
              <Upload className="h-12 w-12 mx-auto mb-4 text-primary/70" aria-hidden="true" />
              <p className="font-subheader text-lg">
                {isDragActive ? 'Drop it' : 'Drag a file here, or click to browse'}
              </p>
              <p className="text-sm text-muted-foreground mt-2 font-body">
                BG3MM export (.json), the game's modsettings.lsx, .csv, .tsv or a plain .txt list
              </p>
            </div>

            <div className="mt-8">
              <label htmlFor="pasted-order" className="block text-sm font-medium mb-2 font-subheader">
                Or paste it directly
              </label>
              <Textarea
                id="pasted-order"
                name="pastedOrder"
                value={pasted}
                onChange={e => setPasted(e.target.value)}
                placeholder={'{"Order": [...]}   or one mod name per line'}
                className="font-mono text-xs h-32"
              />
              <Button
                className="mt-3"
                disabled={!pasted.trim()}
                onClick={() => ingest(pasted, PASTED)}
              >
                Read pasted list
              </Button>
            </div>

            {/*
              Off by default. VOLO holding on to an order across visits is a
              convenience for people who come back to the same list, and a trap
              for everyone else, so it is the user's call rather than ours.
            */}
            <div className="mt-8 border-t border-border/40 pt-4">
              <label className="flex min-h-6 items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="rememberOrder"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#D7A869]"
                />
                <span className="text-sm font-body">
                  Remember this load order on this device
                  <span className="block text-xs text-muted-foreground mt-1">
                    {remember
                      ? 'Your order stays here when you close the tab. It is kept in this browser only, and clearing it removes it.'
                      : 'Off, so VOLO forgets your order when you reload or close the tab. Turn it on if you want to come back to the same list.'}
                  </span>
                </span>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Reading a file swaps this card in without moving focus, so it is
            announced rather than sat there silently. */}
        {parsed && (
          <Card className="border-ornate shadow-bg3" aria-live="polite">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2">
                {parsed.mods.length
                  ? <CheckCircle2 className="h-5 w-5 text-green-500" aria-hidden="true" />
                  : <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />}
                {parsed.mods.length
                  ? `Read ${parsed.mods.length} mod${parsed.mods.length === 1 ? '' : 's'}`
                  : `Nothing could be read from that ${preview?.name === PASTED ? 'list' : 'file'}`}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 font-body">
              {parsed.mods.length > 0 && (
                <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <Stat label="Format" value={parsed.format} />
                  <Stat label="Mods" value={String(parsed.mods.length)} />
                  <Stat label="Sections" value={String(parsed.sections.length)} />
                  <Stat
                    label="With dependencies"
                    value={String(parsed.mods.filter(m => m.dependencies?.length).length)}
                  />
                </dl>
              )}

              {parsed.errors.map((e, i) => (
                <Alert key={i} variant="destructive">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <AlertDescription>{e}</AlertDescription>
                </Alert>
              ))}

              {parsed.warnings.length > 0 && (
                <details className="text-sm text-muted-foreground">
                  <summary className="cursor-pointer">{parsed.warnings.length} warning{parsed.warnings.length === 1 ? '' : 's'}</summary>
                  <ul className="mt-2 space-y-1 pl-4 list-disc">
                    {parsed.warnings.slice(0, 20).map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </details>
              )}

              {parsed.sections.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Found your own section headers ({parsed.sections.slice(0, 6).map(s => s.label).join(', ')}
                  {parsed.sections.length > 6 ? ', and more' : ''}). They are not used to sort this order, but they help most in a
                  submission, because most of what the masterlist knows about
                  categories came from headers somebody wrote by hand.
                </p>
              )}

              {parsed.mods.length > 0 && (
                <Button size="lg" className="w-full" onClick={() => navigate('/optimise')}>
                  <FileJson className="mr-2 h-4 w-4" aria-hidden="true" />
                  Sort {parsed.mods.length} mod{parsed.mods.length === 1 ? '' : 's'}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {!preview && mods.length > 0 && (
          <p className="text-sm text-muted-foreground font-body">
            You already have {mods.length} mod{mods.length === 1 ? '' : 's'} loaded.{' '}
            <button className="underline hover:text-foreground" onClick={() => navigate('/optimise')}>
              Continue where you left off
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs uppercase tracking-wider">{label}</dt>
      <dd className="font-medium mt-0.5">{value}</dd>
    </div>
  );
}
