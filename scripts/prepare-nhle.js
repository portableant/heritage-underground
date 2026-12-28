#!/usr/bin/env node
/**
 * Offline NHLE Data Preparation CLI
 *
 * Converts Historic England National Heritage List for England (NHLE) CSV, GeoJSON,
 * or ArcGIS FeatureServer JSON exports into compact schematic JSON ready for
 * drag-and-drop import or static bundling.
 *
 * Usage:
 *   node scripts/prepare-nhle.js --input raw-nhle.geojson --output nhle-compact.json [--limit 120] [--county Kent]
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseNhleInput } from '../src/utils/nhleSchema.js';

function parseArgs(argv) {
  const args = { input: null, output: null, limit: null, county: null, region: null, atRiskOnly: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if ((token === '--input' || token === '-i') && argv[i + 1]) {
      args.input = argv[++i];
    } else if ((token === '--output' || token === '-o') && argv[i + 1]) {
      args.output = argv[++i];
    } else if ((token === '--limit' || token === '-l') && argv[i + 1]) {
      args.limit = Number(argv[++i]);
    } else if ((token === '--county' || token === '-c') && argv[i + 1]) {
      args.county = argv[++i].toLowerCase();
    } else if ((token === '--region' || token === '-r') && argv[i + 1]) {
      args.region = argv[++i].toLowerCase();
    } else if (token === '--at-risk') {
      args.atRiskOnly = true;
    } else if (token === '--help' || token === '-h') {
      args.help = true;
    }
  }
  return args;
}

function printHelp() {
  console.log(`
NHLE Heritage Underground — Offline Data Preparation Script

Usage:
  node scripts/prepare-nhle.js --input <file.geojson|csv|json> --output <out.json> [options]

Options:
  -i, --input <path>     Source NHLE GeoJSON, CSV, or JSON export (required)
  -o, --output <path>    Destination compact schematic JSON file (default: stdout)
  -l, --limit <n>        Maximum number of heritage stations to output (recommended: 40–150)
  -c, --county <name>    Filter records by County / Unitary Authority (case-insensitive)
  -r, --region <name>    Filter records by Region (case-insensitive)
      --at-risk          Keep only Heritage at Risk entries
  -h, --help             Show this help message
`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.input) {
    printHelp();
    process.exit(args.help ? 0 : 1);
  }

  const inputPath = path.resolve(process.cwd(), args.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`Error: Input file not found: ${inputPath}`);
    process.exit(1);
  }

  const rawText = fs.readFileSync(inputPath, 'utf8');
  let records = parseNhleInput(rawText, path.basename(inputPath));

  if (args.county) {
    records = records.filter((r) => r.county.toLowerCase().includes(args.county));
  }
  if (args.region) {
    records = records.filter((r) => r.region.toLowerCase().includes(args.region));
  }
  if (args.atRiskOnly) {
    records = records.filter((r) => r.atRisk);
  }

  // Prioritise multi-designation interchanges & Grade I / World Heritage sites when limiting
  if (Number.isFinite(args.limit) && args.limit > 0 && records.length > args.limit) {
    const score = (r) =>
      r.designations.length * 10 +
      (r.designations.includes('world-heritage') ? 8 : 0) +
      (r.designations.includes('grade-i') ? 4 : 0) +
      (r.atRisk ? 3 : 0);
    records = [...records].sort((a, b) => score(b) - score(a)).slice(0, args.limit);
  }

  // Compact representation (strip redundant derived URLs; app restores them automatically)
  const compact = records.map((r) => ({
    listEntry: r.listEntry,
    name: r.name,
    designations: r.designations,
    grade: r.grade,
    period: r.period,
    dateText: r.dateText,
    county: r.county,
    district: r.district,
    parish: r.parish,
    region: r.region,
    ngr: r.ngr,
    lat: Number(r.lat.toFixed(5)),
    lng: Number(r.lng.toFixed(5)),
    atRisk: r.atRisk,
    ...(r.riskNote ? { riskNote: r.riskNote } : {}),
    summary: r.summary,
  }));

  const jsonOutput = JSON.stringify(compact, null, 2);
  if (args.output) {
    const outPath = path.resolve(process.cwd(), args.output);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, jsonOutput, 'utf8');
    console.log(`Wrote ${compact.length} normalised NHLE stations to ${outPath}`);
  } else {
    process.stdout.write(`${jsonOutput}\n`);
  }
}

main();
