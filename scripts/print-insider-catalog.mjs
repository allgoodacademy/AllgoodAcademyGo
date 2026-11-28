// Prints, as JSON, the module lists Insider builds from the shared registry
// (public/insider/registry.js). scripts/check-modules.js runs this, so the lists it checks
// are produced by the same code the page runs, not by a second copy of its rules.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { catalogData } from '../public/insider/registry.js';

const registry = JSON.parse(readFileSync(fileURLToPath(new URL('../public/data/modules-registry.json', import.meta.url)), 'utf8'));
process.stdout.write(JSON.stringify(catalogData(registry)));
