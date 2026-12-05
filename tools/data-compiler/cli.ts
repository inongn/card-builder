import fs from 'node:fs';
import path from 'node:path';
import { compileData, formatDiagnostic, hasErrors, serializeDb } from './index.js';

const [cmd, arg] = process.argv.slice(2);

function main(): number {
    if (cmd !== 'check' && cmd !== 'emit') {
        console.error('usage: cli.ts check | emit <out.json>');
        return 2;
    }
    if (cmd === 'emit' && !arg) {
        console.error('usage: cli.ts emit <out.json>');
        return 2;
    }
    const result = compileData();
    for (const d of result.diagnostics) (d.severity === 'error' ? console.error : console.warn)(formatDiagnostic(d));
    const errors = result.diagnostics.filter(d => d.severity === 'error').length;
    const warnings = result.diagnostics.length - errors;
    console.log(`${result.db.length} nodes from ${result.files.length} files: ${errors} error(s), ${warnings} warning(s)`);
    if (hasErrors(result)) return 1;
    if (cmd === 'emit') {
        fs.mkdirSync(path.dirname(path.resolve(arg)), { recursive: true });
        fs.writeFileSync(arg, serializeDb(result.db));
        console.log(`wrote ${arg}`);
    }
    return 0;
}

process.exitCode = main();
