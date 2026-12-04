import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const REPOSITORY_ROOT = resolve(SCRIPT_DIR, '..');
export const STORE_ASSET_DIR = resolve(REPOSITORY_ROOT, 'docs', 'store-assets');
export const SMALL_PROMO_OUTPUT = resolve(STORE_ASSET_DIR, 'small-promo-440x280.png');
export const ICON_SOURCE = resolve(REPOSITORY_ROOT, 'extension', 'icon.svg');
export const MARQUEE_OUTPUT = resolve(STORE_ASSET_DIR, 'marquee-1400x560.png');

const SMALL_PROMO_SPEC = Object.freeze({ width: 440, height: 280, glyphHeight: 202 });
const MARQUEE_SPEC = Object.freeze({ width: 1400, height: 560, glyphHeight: 403 });

// 呼應展示頁與截圖的暖紙色系（#faf8f5 中心漸層至 #e9e1d6 邊緣）與品牌墨色（#252330），
// 避免純白底在 Chrome 商店淺色背景失去卡片邊界感，同時維持簡約置中圖案構圖。
const PAPER_CENTER = '#faf8f5';
const PAPER_MID = '#f3eee7';
const PAPER_EDGE = '#e9e1d6';
const INK_HEX = '#252330';

// icon.svg 內白色主視覺線條在 1254×1254 viewBox 中的精確幾何邊界（x: 224..1050, y: 149..1105）。
const GLYPH_VIEWBOX_BOUNDS = Object.freeze({ x: 224, y: 149, width: 826, height: 956 });

let cachedGlyphPathsPromise = null;
function getIconGlyphVectorPaths() {
    cachedGlyphPathsPromise ??= (async () => {
        const svgSource = await readFile(ICON_SOURCE, 'utf8');
        // icon.svg 包含圓角黑底、四角外側白塊（#FDFDFD）與三條主視覺白色向量路徑（#FAFAFA／#FBFBFB／#FBFAFB）。
        // 直接取出這三條原始貝茲曲線路徑以單一 SVG 原生光柵化，不做點陣縮放或模糊陰影，確保 440×280 小尺寸依然銳利。
        const paths = [...svgSource.matchAll(/<path\s+fill="(#[A-F0-9]{6})"[^>]*\bd="([^"]+)"[^>]*><\/path>/gi)]
            .filter(([, fill]) => {
                const upper = fill.toUpperCase();
                return upper.startsWith('#F') && upper !== '#FDFDFD';
            })
            .map(([, , pathData]) => pathData);
        if (paths.length !== 3) {
            throw new Error(`Expected 3 glyph vector paths in ${ICON_SOURCE}, found ${paths.length}`);
        }
        return Object.freeze(paths);
    })();
    return cachedGlyphPathsPromise;
}

async function renderPromoBanner({ width, height, glyphHeight }) {
    const glyphPaths = await getIconGlyphVectorPaths();
    const scale = glyphHeight / GLYPH_VIEWBOX_BOUNDS.height;
    const translateX = (width - GLYPH_VIEWBOX_BOUNDS.width * scale) / 2 - GLYPH_VIEWBOX_BOUNDS.x * scale;
    const translateY = (height - GLYPH_VIEWBOX_BOUNDS.height * scale) / 2 - GLYPH_VIEWBOX_BOUNDS.y * scale;

    const svg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision">` +
        '<defs>' +
        '<radialGradient id="bg" cx="50%" cy="48%" r="72%">' +
        `<stop offset="0%" stop-color="${PAPER_CENTER}"/>` +
        `<stop offset="58%" stop-color="${PAPER_MID}"/>` +
        `<stop offset="100%" stop-color="${PAPER_EDGE}"/>` +
        '</radialGradient>' +
        '</defs>' +
        `<rect width="${width}" height="${height}" fill="url(#bg)"/>` +
        `<g transform="translate(${translateX.toFixed(4)} ${translateY.toFixed(4)}) scale(${scale.toFixed(6)})" fill="${INK_HEX}" fill-rule="evenodd">` +
        glyphPaths.map((d) => `<path d="${d}"/>`).join('') +
        '</g>' +
        '</svg>'
    );

    return sharp(svg)
        // 商店宣傳圖須為不含 alpha 的 24-bit PNG 或 JPEG。
        .removeAlpha()
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toBuffer();
}

export async function renderMarquee() {
    return renderPromoBanner(MARQUEE_SPEC);
}

export async function renderSmallPromo() {
    return renderPromoBanner(SMALL_PROMO_SPEC);
}

export async function buildStoreAssets() {
    await mkdir(STORE_ASSET_DIR, { recursive: true });
    const [smallPromo, marquee] = await Promise.all([renderSmallPromo(), renderMarquee()]);
    await Promise.all([
        writeFile(SMALL_PROMO_OUTPUT, smallPromo),
        writeFile(MARQUEE_OUTPUT, marquee)
    ]);
    return [SMALL_PROMO_OUTPUT, MARQUEE_OUTPUT];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const outputs = await buildStoreAssets();
    console.log(`Built ${outputs.join(', ')}`);
}
