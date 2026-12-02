// 將 docs/usage-animation/index.html 逐格擷取，輸出使用方法動畫的 MP4 與 GIF。
// 需要 ffmpeg（可用 FFMPEG_PATH 指定路徑）與 Playwright 的 Chromium（npm run test:browser:install）。
// 用法：node scripts/build-usage-animation.mjs [zh] [en] [landscape] [vertical]
//   未指定語言時輸出中英文；未指定版面時輸出橫式（16:9）與直式（9:16，社群分享用）。
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS_ROOT = resolve(REPOSITORY_ROOT, 'docs');
const OUTPUT_DIR = resolve(DOCS_ROOT, 'store-assets');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FPS = 30;
const GIF_FPS = 15;
const SCALE = 1.5; // 畫面放大 1.5 倍輸出：橫式 1920×1080、直式 1080×1920
const LAYOUTS = {
    landscape: { query: '', suffix: '', width: 1280, height: 720, gifWidth: 960 },
    vertical: { query: '&layout=vertical', suffix: '-vertical', width: 720, height: 1280, gifWidth: 540 }
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.js': 'text/javascript', '.css': 'text/css' };

function serveDocs() {
    const server = createServer(async (request, response) => {
        let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
        if (path.endsWith('/')) path += 'index.html';
        const file = resolve(DOCS_ROOT, '.' + path);
        if (!file.startsWith(DOCS_ROOT + sep)) { response.writeHead(403).end(); return; }
        try {
            const body = await readFile(file);
            response.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
        } catch {
            response.writeHead(404).end();
        }
    });
    return new Promise(done => server.listen(0, '127.0.0.1', () => done(server)));
}

function run(args, input) {
    return new Promise((done, fail) => {
        const child = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
        child.on('error', fail);
        child.on('exit', code => code === 0 ? done() : fail(new Error(`ffmpeg exited with code ${code}`)));
        if (input) input(child.stdin);
    });
}

async function record(browser, origin, lang, layout) {
    const { query, suffix, width, height, gifWidth } = LAYOUTS[layout];
    const name = `usage-demo-${lang}${suffix}`;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: SCALE });
    await page.goto(`${origin}/usage-animation/?record&lang=${lang}${query}`);
    await page.waitForFunction(() => window.__ready === true);
    const duration = await page.evaluate(() => window.__duration);
    const frames = Math.round(duration * FPS);

    const mp4 = join(OUTPUT_DIR, `${name}.mp4`);
    let feed;
    const encoding = run([
        '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4
    ], stdin => { feed = stdin; });
    for (let frame = 0; frame < frames; frame++) {
        await page.evaluate(t => window.__seek(t), frame / FPS);
        const png = await page.screenshot({ type: 'png' });
        if (!feed.write(png)) await new Promise(done => feed.once('drain', done));
        if (frame % FPS === 0) process.stdout.write(`\r${name}: ${frame / FPS}s / ${duration}s`);
    }
    feed.end();
    await encoding;
    process.stdout.write(`\r${name}: ${duration}s / ${duration}s\n`);
    await page.close();

    const gif = join(OUTPUT_DIR, `${name}.gif`);
    const palette = join(OUTPUT_DIR, `.palette-${name}.png`);
    const filters = `fps=${GIF_FPS},scale=${gifWidth}:-1:flags=lanczos`;
    await run(['-i', mp4, '-vf', `${filters},palettegen=max_colors=192:stats_mode=diff`, palette]);
    await run(['-i', mp4, '-i', palette, '-lavfi', `${filters}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, gif]);
    await rm(palette, { force: true });
    return [mp4, gif];
}

const args = process.argv.slice(2);
const unknown = args.filter(arg => !['zh', 'en', ...Object.keys(LAYOUTS)].includes(arg));
if (unknown.length) throw new Error(`Unknown arguments: ${unknown.join(', ')}`);
const pick = all => { const chosen = all.filter(value => args.includes(value)); return chosen.length ? chosen : all; };
const langs = pick(['zh', 'en']);
const layouts = pick(Object.keys(LAYOUTS));

await mkdir(OUTPUT_DIR, { recursive: true });
const server = await serveDocs();
const browser = await chromium.launch();
try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    for (const layout of layouts) {
        for (const lang of langs) {
            const outputs = await record(browser, origin, lang, layout);
            outputs.forEach(file => console.log(`Built ${file}`));
        }
    }
} finally {
    await browser.close();
    server.close();
}
