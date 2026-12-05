// Deterministic JSON helpers for the golden corpus.
//
// normalize(value) turns arbitrary engine output into plain JSON-safe data:
//   - object keys sorted
//   - undefined dropped from objects, null in arrays
//   - NaN / +-Infinity / bigint / functions / cycles become tagged strings ("~NaN", ...)
//   - non-enumerable properties ignored
// serialize(value) = compact JSON of the normalized value.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export function normalize(value, stack = []) {
    if (value === null || value === undefined) return null;
    switch (typeof value) {
        case 'string':
        case 'boolean':
            return value;
        case 'number':
            if (Number.isNaN(value)) return '~NaN';
            if (value === Infinity) return '~Infinity';
            if (value === -Infinity) return '~-Infinity';
            if (Object.is(value, -0)) return 0;
            return value;
        case 'bigint':
            return `~bigint:${value}`;
        case 'function':
            return '~function';
        case 'symbol':
            return '~symbol';
        default:
            break;
    }
    if (stack.includes(value)) return '~circular';
    stack.push(value);
    let out;
    if (Array.isArray(value)) {
        out = value.map(v => normalize(v, stack));
    } else if (value instanceof Map) {
        out = normalize(Object.fromEntries(value), stack);
    } else if (value instanceof Set) {
        out = [...value].map(v => normalize(v, stack));
    } else {
        out = {};
        for (const k of Object.keys(value).sort()) {
            const v = value[k];
            if (v === undefined) continue;
            out[k] = normalize(v, stack);
        }
    }
    stack.pop();
    return out;
}

export function serialize(value) {
    return JSON.stringify(normalize(value));
}

// gzip with fixed header so output bytes are reproducible (Node writes mtime 0).
export function gzip(str) {
    return zlib.gzipSync(Buffer.from(str, 'utf8'), { level: 9 });
}

export function gunzipToString(buf) {
    return zlib.gunzipSync(buf).toString('utf8');
}

export function writeGz(file, str) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const buf = gzip(str);
    fs.writeFileSync(file, buf);
    return buf.length;
}

export function readGz(file) {
    return gunzipToString(fs.readFileSync(file));
}

export function walkFiles(dir, base = dir) {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) out.push(...walkFiles(full, base));
        else out.push(path.relative(base, full).split(path.sep).join('/'));
    }
    return out.sort();
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

function joinPath(p, key) {
    if (typeof key === 'number') return `${p}[${key}]`;
    return p === '' ? String(key) : `${p}.${key}`;
}

/**
 * Structural diff of two normalized JSON values.
 * Returns an array of {path, oldValue, newValue, kind} (kind: changed|added|removed).
 * Stops collecting after `limit` entries but keeps counting via the returned `total`.
 */
export function diffJson(a, b, limit = Infinity) {
    const diffs = [];
    let total = 0;
    const push = (d) => { total++; if (diffs.length < limit) diffs.push(d); };
    (function rec(x, y, p) {
        if (x === y) return;
        const xa = Array.isArray(x), ya = Array.isArray(y);
        const xo = x !== null && typeof x === 'object' && !xa;
        const yo = y !== null && typeof y === 'object' && !ya;
        if (xa && ya) {
            const n = Math.max(x.length, y.length);
            for (let i = 0; i < n; i++) {
                if (i >= x.length) push({ path: joinPath(p, i), kind: 'added', newValue: y[i] });
                else if (i >= y.length) push({ path: joinPath(p, i), kind: 'removed', oldValue: x[i] });
                else rec(x[i], y[i], joinPath(p, i));
            }
            return;
        }
        if (xo && yo) {
            const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
            for (const k of [...keys].sort()) {
                if (!(k in x)) push({ path: joinPath(p, k), kind: 'added', newValue: y[k] });
                else if (!(k in y)) push({ path: joinPath(p, k), kind: 'removed', oldValue: x[k] });
                else rec(x[k], y[k], joinPath(p, k));
            }
            return;
        }
        push({ path: p, kind: 'changed', oldValue: x, newValue: y });
    })(a, b, '');
    return { diffs, total };
}

export function brief(value, max = 100) {
    let s = value === undefined ? 'undefined' : JSON.stringify(value);
    if (s === undefined) s = String(value);
    if (s.length > max) s = s.slice(0, max - 3) + '...';
    return s;
}

/** Like brief() for two values; long differing strings are cut around the first difference. */
export function briefPair(a, b, max = 100) {
    if (typeof a === 'string' && typeof b === 'string' && (a.length > max || b.length > max)) {
        let i = 0;
        while (i < a.length && i < b.length && a[i] === b[i]) i++;
        const start = Math.max(0, i - 30);
        const w = max - 30;
        const cut = (s) => (start > 0 ? '...' : '') + JSON.stringify(s.slice(start, start + w)) + (s.length > start + w ? '...' : '');
        return [`${cut(a)} (first difference at char ${i})`, cut(b)];
    }
    return [brief(a, max), brief(b, max)];
}
