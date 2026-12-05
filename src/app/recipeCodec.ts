/**
 * Alphanumeric recipe encoder and decoder.
 * Compresses character recipes using DEFLATE and encodes to Base62 [0-9A-Za-z].
 * 
 * Guarantees 100% strictly alphanumeric output (no symbols, no padding, safe for URL/copy-paste).
 * Only this format is decoded: anything else (raw JSON, Base64, other compression formats) is rejected.
 */

import type { Recipe } from '../engine/recipe';

/** Wire shape of a shared recipe: the engine `Recipe`, with entries kept opaque (decoded straight from user input). */
export interface RecipeLike { inputs: Recipe['inputs']; slots: Recipe['slots'] }

export interface RecipeMeta { name: string; level: number; image: string; classId: string; speciesId: string }

const CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CHAR_MAP = new Map<string, bigint>();
for (let i = 0; i < CHARSET.length; i++) {
    CHAR_MAP.set(CHARSET[i], BigInt(i));
}

/**
 * Encode Uint8Array to strictly alphanumeric Base62 string.
 * Preserves leading zero bytes by prefixing '0'.
 */
export function bytesToBase62(bytes: Uint8Array | null | undefined): string {
    if (!bytes || bytes.length === 0) return '';
    let leadingZeros = 0;
    while (leadingZeros < bytes.length && bytes[leadingZeros] === 0) {
        leadingZeros++;
    }

    let num = 0n;
    for (let i = leadingZeros; i < bytes.length; i++) {
        num = (num << 8n) | BigInt(bytes[i]);
    }

    let encoded = '';
    while (num > 0n) {
        const remainder = Number(num % 62n);
        num = num / 62n;
        encoded = CHARSET[remainder] + encoded;
    }

    return '0'.repeat(leadingZeros) + encoded;
}

/**
 * Decode Base62 string back to Uint8Array.
 */
export function base62ToBytes(str: string | null | undefined): Uint8Array<ArrayBuffer> {
    if (!str || str.length === 0) return new Uint8Array(0);
    let leadingZeros = 0;
    while (leadingZeros < str.length && str[leadingZeros] === '0') {
        leadingZeros++;
    }

    let num = 0n;
    for (let i = leadingZeros; i < str.length; i++) {
        const val = CHAR_MAP.get(str[i]);
        if (val === undefined) {
            throw new Error(`Invalid alphanumeric Base62 character: '${str[i]}'`);
        }
        num = num * 62n + val;
    }

    if (num === 0n) {
        return new Uint8Array(leadingZeros);
    }

    const hex = num.toString(16);
    const paddedHex = hex.length % 2 === 0 ? hex : '0' + hex;
    const byteLen = paddedHex.length / 2;
    const result = new Uint8Array(leadingZeros + byteLen);
    for (let i = 0; i < byteLen; i++) {
        result[leadingZeros + i] = parseInt(paddedHex.substring(i * 2, i * 2 + 2), 16);
    }
    return result;
}

/** The slice of `node:zlib` used when CompressionStream is unavailable (tests, tools); the app tsconfig has no Node types. */
interface NodeZlib {
    deflateRawSync(bytes: Uint8Array): Uint8Array;
    inflateRawSync(bytes: Uint8Array): Uint8Array;
}

/** Node globals, read defensively since the same module runs in the browser. */
const nodeGlobals = globalThis as unknown as {
    process?: { versions?: { node?: string } };
};

async function getNodeZlib(): Promise<NodeZlib | null> {
    if (typeof window === 'undefined' && typeof nodeGlobals.process !== 'undefined' && nodeGlobals.process?.versions?.node) {
        try {
            const zlibPkg = 'node:' + 'zlib';
            return await import(/* @vite-ignore */ zlibPkg);
        } catch {
            return null;
        }
    }
    return null;
}

/**
 * Compress Uint8Array using raw DEFLATE.
 */
async function compressBytes(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
    if (typeof CompressionStream !== 'undefined') {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const chunks: Uint8Array[] = [];
        const reader = cs.readable.getReader();
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            chunks.push(value);
        }
        const total = chunks.reduce((acc, c) => acc + c.length, 0);
        const out = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
            out.set(c, offset);
            offset += c.length;
        }
        return out;
    }

    // Node.js environment fallback
    const zlib = await getNodeZlib();
    if (zlib) {
        return new Uint8Array(zlib.deflateRawSync(bytes));
    }

    throw new Error('CompressionStream is not supported in this environment');
}

/**
 * Decompress raw DEFLATE (the only format `encodeRecipe` writes).
 */
async function decompressBytes(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
    if (typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        // Corrupt input rejects these as well as the read below; the read reports it, so these must not go unhandled.
        writer.write(bytes).catch(() => {});
        writer.close().catch(() => {});
        const chunks: Uint8Array[] = [];
        const reader = ds.readable.getReader();
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            chunks.push(value);
        }
        const total = chunks.reduce((acc, c) => acc + c.length, 0);
        const out = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
            out.set(c, offset);
            offset += c.length;
        }
        return out;
    }

    // Node.js environment fallback
    const zlib = await getNodeZlib();
    if (zlib) return new Uint8Array(zlib.inflateRawSync(bytes));

    throw new Error('Failed to decompress recipe data: unsupported environment');
}

/**
 * Encode a character recipe or character object into a compact, strictly alphanumeric string.
 * @param {Object} recipeOrCharacter - Character recipe { inputs, slots } or character summary
 * @returns {Promise<string>} Strictly alphanumeric encoded string [0-9A-Za-z]
 */
export async function encodeRecipe(recipeOrCharacter: (Partial<RecipeLike> & { recipe?: Partial<RecipeLike> }) | null | undefined): Promise<string> {
    if (!recipeOrCharacter) {
        throw new Error('Recipe or character object is required');
    }

    const recipe: Partial<RecipeLike> = recipeOrCharacter.recipe || recipeOrCharacter;
    if (!recipe.inputs || !recipe.slots) {
        throw new Error('Recipe must contain inputs and slots arrays');
    }

    const payload = {
        v: 1,
        inputs: recipe.inputs,
        slots: recipe.slots
    };

    const jsonStr = JSON.stringify(payload);
    const rawBytes = new TextEncoder().encode(jsonStr);
    const compressed = await compressBytes(rawBytes);
    return bytesToBase62(compressed);
}

/**
 * Decode an encoded string into a recipe object { inputs, slots }.
 * @param {string} encoded - Alphanumeric encoded string
 * @returns {Promise<{ inputs: Array, slots: Array }>}
 */
export async function decodeRecipe(encoded: string): Promise<RecipeLike> {
    if (!encoded || typeof encoded !== 'string') {
        throw new Error('Encoded recipe string is required');
    }

    const trimmed = encoded.trim();
    if (!trimmed) {
        throw new Error('Encoded recipe string cannot be empty');
    }

    if (/^[0-9A-Za-z]+$/.test(trimmed)) {
        try {
            const decompressed = await decompressBytes(base62ToBytes(trimmed));
            const parsed = JSON.parse(new TextDecoder().decode(decompressed));
            if (parsed.v === 1 && parsed.inputs && parsed.slots) {
                return { inputs: parsed.inputs, slots: parsed.slots };
            }
        } catch {
            // Not a recipe: reported below
        }
    }

    throw new Error('Invalid or corrupted character recipe string');
}

/**
 * Check whether a string is a valid encoded recipe.
 * @param {string} str
 * @returns {Promise<boolean>}
 */
export async function isRecipeStringValid(str: string): Promise<boolean> {
    try {
        const recipe = await decodeRecipe(str);
        return Boolean(recipe && Array.isArray(recipe.inputs) && Array.isArray(recipe.slots));
    } catch {
        return false;
    }
}

/**
 * Quick preview of metadata from recipe inputs without needing the full CharacterBuilder.
 * @param {Object} recipe - { inputs: Array, slots: Array }
 * @returns {{ name: string, level: number, image: string, classId: string, speciesId: string }}
 */
export function extractRecipeMeta(recipe: Partial<RecipeLike> | null | undefined): RecipeMeta {
    const meta = {
        name: 'Unnamed Character',
        level: 1,
        image: '',
        classId: '',
        speciesId: ''
    };

    if (!recipe) return meta;

    if (Array.isArray(recipe.inputs)) {
        for (const input of recipe.inputs) {
            const lastStep = input.path?.[input.path.length - 1];
            if (!lastStep) continue;
            if (lastStep.id === 'name' && input.value) meta.name = String(input.value);
            if (lastStep.id === 'level' && input.value) meta.level = Number(input.value) || 1;
            if (lastStep.id === 'image' && input.value) meta.image = String(input.value);
        }
    }

    if (Array.isArray(recipe.slots)) {
        for (const slot of recipe.slots) {
            const firstStep = slot.path?.[0];
            if (!firstStep) continue;
            if (firstStep.id === 'class' && slot.propertyId) meta.classId = slot.propertyId;
            if (firstStep.id === 'species' && slot.propertyId) meta.speciesId = slot.propertyId;
        }
    }

    return meta;
}
