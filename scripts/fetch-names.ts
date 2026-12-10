/**
 * Collects the English and Ukrainian names Wikidata records for the pack's trees and
 * mammals, shrubs and wildflowers (item labels and taxon common names, P1843), with each item's ID, into
 * data/pack-sources/wikidata-names.json. The names in the curation files are picked by hand
 * from these, and the pack build checks each pick is among them. The build reads this
 * file, so it runs offline; rerun this only when the species lists change.
 *
 * Only Latin names are sent. Usage: node scripts/fetch-names.ts
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { MAMMALS } from '../data/pack-sources/mammals.ts';
import { PLANTS } from '../data/pack-sources/plants.ts';
import { TREES } from '../data/pack-sources/trees.ts';
import { ROOT } from './lib/download.ts';

const OUT = join(ROOT, 'data', 'pack-sources', 'wikidata-names.json');
const ENDPOINT = 'https://query.wikidata.org/sparql';

const latinNames = [...Object.keys(TREES), ...Object.keys(MAMMALS), ...Object.keys(PLANTS)].sort();

const query = `
SELECT ?name ?item ?value WHERE {
  VALUES ?name { ${latinNames.map((name) => JSON.stringify(name)).join(' ')} }
  ?item wdt:P225 ?name ; wdt:P105 wd:Q7432 .
  # All ranks but deprecated: wdt: keeps only the best rank, across every language at once
  { ?item rdfs:label ?value } UNION {
    ?item p:P1843 ?statement .
    ?statement ps:P1843 ?value ; wikibase:rank ?rank .
    FILTER (?rank != wikibase:DeprecatedRank)
  }
  FILTER (lang(?value) IN ("en", "en-gb", "uk"))
}`;

const binding = z.object({ value: z.string() });
const results = z.object({
  results: z.object({
    bindings: z.array(
      z.object({
        name: binding,
        item: binding,
        value: z.object({ value: z.string(), 'xml:lang': z.string() }),
      }),
    ),
  }),
});

const response = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query)}`, {
  headers: { accept: 'application/sparql-results+json', 'user-agent': 'stezhka-pack-build/1.0' },
});
if (!response.ok) throw new Error(`Wikidata: HTTP ${String(response.status)}`);

const names: Record<string, { qid: string; en: string[]; uk: string[] }> = {};
for (const row of results.parse(await response.json()).results.bindings) {
  const qid = row.item.value.replace('http://www.wikidata.org/entity/', '');
  const entry = (names[row.name.value] ??= { qid, en: [], uk: [] });
  if (entry.qid !== qid) {
    console.warn(`${row.name.value}: more than one item (${qid}); keeping ${entry.qid}`);
    continue;
  }
  const list = row.value['xml:lang'] === 'uk' ? entry.uk : entry.en;
  if (!list.includes(row.value.value)) list.push(row.value.value);
}
for (const entry of Object.values(names)) {
  entry.en.sort();
  entry.uk.sort();
}

const missing = latinNames.filter((name) => !names[name]);
if (missing.length > 0) console.warn(`Not on Wikidata: ${missing.join(', ')}`);

const sorted = Object.fromEntries(Object.entries(names).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(OUT, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`Wrote ${String(Object.keys(names).length)} names to ${OUT}`);
