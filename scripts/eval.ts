/**
 * The honesty table: runs an evaluation set through `src/identify/` (the scorer the app
 * uses) and prints top-1, top-3, calibration error, how often it answers and how often it is
 * right when it does, beside the raw identifier, with a reliability plot.
 *
 * Calibration is fitted on one half of the set and every number is measured on the other.
 * With --write, the fitted temperature goes into src/config/calibration.ts with the set's
 * hash; synthetic sets are refused.
 *
 * Several sets are pooled into one (an item in two sets counts once), as when one
 * calibration is fitted over winter and spring together.
 *
 * Usage: pnpm eval data/eval/<set>.json [<set>.json …] [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { CALIBRATION } from '../src/config/calibration.ts';
import { DECISION, PRIOR } from '../src/config/identify.ts';
import { fitTemperature, type Calibration, type Labelled } from '../src/identify/calibrate.ts';
import { identify } from '../src/identify/identify.ts';
import { report, type Outcome, type Report } from '../src/identify/metrics.ts';
import type { Identification } from '../src/identify/types.ts';
import { pack as packSchema } from '../src/pack/schema.ts';
import { ROOT, sha256 } from './lib/download.ts';
import { evalSet, type EvalSet } from './lib/eval-set.ts';

const args = process.argv.slice(2);
const files = args.filter((arg) => !arg.startsWith('--'));
const flags = args.filter((arg) => arg.startsWith('--'));
if (files.length === 0) {
  console.error('Usage: pnpm eval data/eval/<set>.json [<set>.json …] [--write]');
  process.exit(2);
}
const read = files.map((file) => readFileSync(resolve(file)));
const sets = read.map((bytes) => evalSet.parse(JSON.parse(bytes.toString('utf8'))));
const set = pooled(sets);
const setHash = sha256(Buffer.concat(read));

function pooled([first, ...rest]: EvalSet[]): EvalSet {
  if (!first) throw new Error('No set');
  for (const other of rest) {
    if (other.identifier !== first.identifier || other.synthetic !== first.synthetic)
      throw new Error(`${other.name} can't be pooled with ${first.name}`);
  }
  const once = <T extends { id: string }>(list: T[]) => [
    ...new Map(list.map((x) => [x.id, x])).values(),
  ];
  return {
    ...first,
    name: [first, ...rest].map((s) => s.name).join('+'),
    about: [first, ...rest].map((s) => s.about).join('; and '),
    sources: once([first, ...rest].flatMap((s) => s.sources)),
    items: once([first, ...rest].flatMap((s) => s.items)),
  };
}
const pack = packSchema.parse(
  JSON.parse(readFileSync(join(ROOT, 'data', 'pack', 'pack.json'), 'utf8')),
);
const species = new Map(pack.species.map((s) => [s.id, s]));
const speciesById = (id: string) => species.get(id) ?? null;

// Fixed by the item's id, so the halves stay the same as the set grows
const heldOut = (id: string) => parseInt(sha256(Buffer.from(id)).slice(0, 2), 16) % 2 === 0;
const fitHalf = set.items.filter((i) => !heldOut(i.id));
const testHalf = set.items.filter((i) => heldOut(i.id));

// --- Raw: the identifier alone, its scores shown as if they were probabilities ------------

function raw(item: EvalSet['items'][number]): Identification {
  const ranked = item.scores.toSorted((a, b) => b.score - a.score).slice(0, 3);
  if (ranked.length === 0) return { status: 'unknown', whatWouldHelp: [] };
  return {
    status: 'candidates',
    candidates: ranked.map((s) => ({
      taxonId: s.taxonId,
      probability: s.score,
      clues: [
        { message: 'clue.seasonUsual', values: {}, evidence: { type: 'prior', reason: 'season' } },
      ],
    })),
    somethingElse: 0,
  };
}

// --- Stezhka: prior, calibration fitted on the other half, decision rule -------------------

const samples: Labelled[] = fitHalf.flatMap((item) =>
  item.scores.map((s) => ({ score: s.score, correct: s.taxonId === item.truth })),
);
const fitted: Calibration = {
  method: 'temperature',
  temperature: fitTemperature(samples),
  evalSet: { name: set.name, sha256: setHash },
};

/** Every species the identifier names counts as here and in season: what the prior adds */
const noPrior = (id: string) => {
  const any = pack.species[0];
  return any ? { ...any, id, presence: any.presence.map(() => 1) } : null;
};

function stezhka(
  item: EvalSet['items'][number],
  calibration: Calibration,
  lookup = speciesById,
): Identification {
  return identify(
    {
      scores: item.scores.map((s) => ({ ...s, clues: [] })),
      observedAt: item.observedAt,
      timeZone: item.timeZone,
      calibration,
      whatWouldHelp: [],
    },
    lookup,
    { prior: PRIOR, decision: DECISION },
  ).identification;
}

const outcomes = (run: (item: EvalSet['items'][number]) => Identification): Outcome[] =>
  testHalf.map((item) => ({ truth: item.truth, identification: run(item) }));
const rawReport = report(outcomes(raw));
const configured: Calibration = CALIBRATION[set.identifier];
const configuredReport = report(outcomes((item) => stezhka(item, configured)));
const fittedReport = report(outcomes((item) => stezhka(item, fitted)));
const noPriorReport = report(outcomes((item) => stezhka(item, fitted, noPrior)));

// --- Output --------------------------------------------------------------------------------

const pct = (x: number | null) => (x === null ? '—' : `${String(Math.round(x * 100))}%`);
const row = (label: string, r: Report) =>
  `| ${label} | ${set.name} (${String(r.items)}) | ${pct(r.top1)} | ${pct(r.top3)} | ${pct(r.calibrationError)} | ` +
  `${pct(r.answered)} | ${pct(r.accuracyWhenAnswering)} |`;

console.log(`\n${set.name}: ${set.about}`);
console.log(
  `sha256 ${setHash.slice(0, 12)}; fitted on ${String(fitHalf.length)}, measured on ${String(testHalf.length)}\n`,
);
console.log(
  '| Identifier | Evaluation set | Top-1 | Top-3 | Calibration error | Answers given | Accuracy when answering |',
);
console.log('|---|---|---|---|---|---|---|');
console.log(row(`${set.identifier} raw`, rawReport));
console.log(
  row(
    `Stezhka ${set.identifier}, configured (T=${configured.temperature.toFixed(2)}${configured.evalSet ? '' : ', uncalibrated'})`,
    configuredReport,
  ),
);
console.log(
  row(`Stezhka ${set.identifier}, fitted (T=${fitted.temperature.toFixed(2)})`, fittedReport),
);
console.log(row(`Stezhka ${set.identifier}, fitted, without the prior`, noPriorReport));

console.log('\nReliability, fitted: confidence of the top answer against how often it was right');
for (const bin of fittedReport.reliability) {
  if (bin.count === 0) continue;
  const bar = (x: number) => '█'.repeat(Math.round(x * 20)).padEnd(20, '·');
  console.log(
    `  ${pct(bin.from).padStart(4)}–${pct(bin.to).padEnd(4)} said ${bar(bin.meanConfidence)} ` +
      `right ${bar(bin.accuracy)} (${String(bin.count)})`,
  );
}

if (set.synthetic)
  console.log(
    '\nSynthetic set: these numbers test the harness and mean nothing about the identifier.',
  );

if (flags.includes('--write')) {
  if (set.synthetic) {
    console.error('\nRefusing --write: calibration is never fitted on a synthetic set.');
    process.exit(1);
  }
  const path = join(ROOT, 'src', 'config', 'calibration.ts');
  const source = readFileSync(path, 'utf8');
  // One entry, on one line or as Prettier wraps it (ending in `},` at the same indent)
  const line = new RegExp(`^  ${set.identifier}: \\{(?:.*\\},|[\\s\\S]*?\\n  \\},)$`, 'm');
  if (!line.test(source)) throw new Error(`No ${set.identifier} line in ${path}`);
  const entry =
    `  ${set.identifier}: { method: 'temperature', temperature: ${fitted.temperature.toFixed(4)}, ` +
    `evalSet: { name: '${set.name}', sha256: '${setHash}' } },`;
  const config = await resolveConfig(path);
  writeFileSync(path, await format(source.replace(line, entry), { ...config, filepath: path }));
  console.log(`\nWrote ${set.identifier} calibration to src/config/calibration.ts`);
}
