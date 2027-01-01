// SuperSkope • https://docs.superskope.com/developers/quickstart
// Node.js 24.2+. By default this uses fictional data and makes no requests.
// For a live read set SUPERSKOPE_API_KEY privately and run with --live.

export function examplePages() {
  const until = Date.parse('2026-12-16T08:00:00Z') / 1000;
  const groups = ['Orchard delivery', 'Studio proofs'];
  return groups.map((name, index) => {
    const chatId = `12000000000000000${index + 1}@g.us`;
    return {
      accountId: 'sample-number', view: 'unanswered', since: until - 86400, until,
      coverage: { source: 'recorded_events', complete: false, queriedAt: until },
      total: groups.length, chatNames: { [chatId]: name },
      results: [{ chatId, message: {
        timestamp: until - (index + 1) * 900, fromMe: false, fromTeam: false,
        text: index ? 'Is the proof ready?' : 'Which gate should we use?'
      } }],
      hasMore: index === 0, nextOffset: index === 0 ? 1 : null
    };
  });
}

// Only copy the fields needed for review. Keep the same account and time range
// across pages, and never present an interrupted scan as an empty queue.
export function createReport() {
  const groups = new Map();
  let account, since, until, total, partial = false, done = false;
  const iso = seconds => new Date(seconds * 1000).toISOString();
  function add(page) {
    if (done || page?.view !== 'unanswered' || !page.accountId ||
        !Number.isSafeInteger(page.since) || page.since <= 0 ||
        !Number.isSafeInteger(page.until) || page.until < page.since ||
        !Number.isSafeInteger(page.total) || page.total < 0 ||
        !Array.isArray(page.results) || typeof page.hasMore !== 'boolean') {
      throw Error('Invalid stored inbox response.');
    }
    if (!account) ({ accountId: account, since, until, total } = page);
    if (page.accountId !== account || page.since !== since || page.until !== until || page.total !== total) {
      throw Error('The inbox changed during the read. Start again.');
    }
    partial ||= page.coverage?.complete !== true || page.coverage?.older === 'partial';
    for (const { chatId, message } of page.results) {
      if (typeof chatId !== 'string' || !/^\d[\d-]*@g\.us$/.test(chatId) ||
          !Number.isSafeInteger(message?.timestamp) || message.timestamp < since ||
          message.timestamp > until || message.fromMe || message.fromTeam || groups.has(chatId)) {
        throw Error('Unexpected or repeated group. Start again.');
      }
      const name = page.chatNames?.[chatId];
      groups.set(chatId, {
        group: typeof name === 'string' && name.trim() ? name.trim() : chatId,
        latestIncoming: iso(message.timestamp), chatId
      });
    }
    if (page.hasMore ? !page.results.length || page.nextOffset !== groups.size || groups.size >= total
                     : page.nextOffset !== null || groups.size !== total) {
      throw Error('Invalid stored inbox pagination.');
    }
    done = !page.hasMore;
    return page.nextOffset;
  }
  function finish() {
    if (!done) throw Error('Incomplete stored inbox read.');
    return {
      since: iso(since), until: iso(until),
      coverage: partial ? 'Partial. Earlier or unrecorded messages may be missing.' : 'Complete for this window',
      matches: total,
      note: total ? 'Review the latest incoming messages.' : 'No matching groups in the visible history.',
      groups: [...groups.values()]
    };
  }
  return { add, finish };
}

export async function readGroups(key, request = fetch, until = Math.floor(Date.now() / 1000)) {
  if (!/^ss_api_\S+$/.test(key)) throw Error('Set SUPERSKOPE_API_KEY to a read-only customer key.');
  const report = createReport();
  const since = until - 86400;
  let offset = 0;
  do {
    const query = new URLSearchParams({ view: 'unanswered', kind: 'group', since, until, limit: 100, offset });
    let response;
    try {
      response = await request('https://api.superskope.com/api/v1/stored-inbox?' + query, {
        method: 'GET', redirect: 'error', signal: AbortSignal.timeout(40000),
        headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' }
      });
    } catch {
      throw Error('Stored inbox request failed. Check your connection and try again.');
    }
    if (!response.ok) throw Error(`Stored inbox request failed (HTTP ${response.status}).`);
    let page;
    try { page = await response.json(); }
    catch { throw Error('Expected a JSON response from the stored inbox.'); }
    if (page?.since !== since || page.until !== until) throw Error('Unexpected time range.');
    offset = report.add(page);
  } while (offset !== null);
  return report.finish();
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 0) {
      const report = createReport();
      for (const page of examplePages()) report.add(page);
      console.log(JSON.stringify({ example: true, ...report.finish() }, null, 2));
    } else if (args.length === 1 && args[0] === '--live') {
      console.log(JSON.stringify(await readGroups(process.env.SUPERSKOPE_API_KEY), null, 2));
    } else {
      throw Error('Usage: node unanswered-groups.mjs [--live]');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
