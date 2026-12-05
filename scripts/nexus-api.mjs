/**
 * One way to call the Nexus GraphQL API, shared by the listing crawl, the
 * masterlist search and the requirements crawl.
 *
 * It sends the API key when there is one. If Nexus rejects the key, it says so
 * where a person will see it (a warning on the Actions run, a line in the step
 * summary, and the console) and sends every later request in this run without
 * the key. The GraphQL API serves the same read queries to anonymous callers,
 * so the crawl keeps working while the key gets replaced.
 *
 * Written after the key stopped working on 16 October 2026 and nobody noticed
 * for seven weeks. Each script logged "status 401, stopping" in a step that
 * still passed, the Nexus catalogue froze at 22,662 listings, and every run
 * showed green.
 */

import fs from 'fs';

export const ENDPOINT = 'https://api.nexusmods.com/v2/graphql';

const BASE_HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent': 'VOLO/1.0 (volobg3.com; load order tool)',
  'Application-Name': 'VOLO',
  'Application-Version': '1.0.0',
};

let keyRejected = false;

/** Whether this run has seen Nexus reject the key. */
export const nexusKeyRejected = () => keyRejected;

/**
 * Report the rejected key once per run, in every place someone might look.
 * The ::warning:: line puts an annotation on the Actions run page.
 */
function reportRejectedKey(script) {
  const line = `NEXUS_API_KEY was rejected by Nexus (401). ${script} is crawling without it. `
    + 'Generate a new personal API key on Nexus and update the NEXUS_API_KEY secret and your .env.';
  console.log(`::warning title=Nexus API key rejected::${line}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n**Nexus API key rejected.** ${line}\n`); } catch { /* the console line still stands */ }
  }
}

/**
 * POST one GraphQL query. Returns the fetch Response, like fetch does, so the
 * callers keep their own status, quota and error handling.
 *
 * @param {string} query the GraphQL query text
 * @param {object} options
 * @param {string} [options.key] the API key, if there is one
 * @param {string} options.script the calling script's name, for the warning
 */
export async function nexusQuery(query, { key, script }) {
  const send = withKey => fetch(ENDPOINT, {
    method: 'POST',
    headers: withKey && key ? { apikey: key, ...BASE_HEADERS } : BASE_HEADERS,
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(60_000),
  });

  if (keyRejected || !key) return send(false);
  const res = await send(true);
  if (res.status !== 401) return res;
  keyRejected = true;
  reportRejectedKey(script);
  return send(false);
}
