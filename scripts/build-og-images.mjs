import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';
import sharp from 'sharp';

// Social preview cards (Open Graph, 1200x630) for the demo site, one per language.
// Rendered via local Chromium with locally installed CJK fonts and downsampled with
// sharp, so the output JPEGs are committed and this script is run on demand
// (npm run build:og) rather than in every build.
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ASSETS = resolve(ROOT, 'docs', 'landing', 'store-assets');
const WIDTH = 1200;
const HEIGHT = 630;

const COPY = {
    zh: {
        lang: 'zh-Hant',
        output: 'og-zh.jpg',
        kicker: '電腦版 Chrome 擴充功能',
        lines: ['補上 Threads', '少掉的三個鍵'],
        period: '。',
        features: ['乾淨的原始連結', '複製貼文內文', '下載圖片與影片'],
        postTime: '2 小時',
        postText: '景點還沒逛完，先被橘貓的瑜伽姿勢耽誤十分鐘。',
        toolLegend: 'Threads Plugin 工具'
    },
    en: {
        lang: 'en',
        output: 'og-en.jpg',
        kicker: 'Chrome extension for desktop',
        lines: ['The three buttons', 'Threads left out'],
        period: '.',
        features: ['Clean original links', 'Copy post text', 'Download photos & videos'],
        postTime: '2h',
        postText: "Hadn't even finished sightseeing before this orange cat's yoga session held me up for ten minutes.",
        toolLegend: 'Threads Plugin tools'
    }
};

const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const copyTextIcon = (strokeWidth) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h8"/></svg>`;
const downloadIcon = (strokeWidth) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12M7.5 11.5 12 16l4.5-4.5M4.5 20h15"/></svg>`;

async function loadAssets() {
    const [photoBuf, iconBuf, cleanLinkSvg] = await Promise.all([
        readFile(resolve(ASSETS, 'post_img.webp')),
        readFile(resolve(ASSETS, 'icon-128.png')),
        readFile(resolve(ASSETS, 'clean-link.svg'), 'utf8')
    ]);
    const cleanLinkPath = cleanLinkSvg.match(/\sd="([^"]+)"/)?.[1] || '';
    const cleanLinkBox = cleanLinkSvg.match(/viewBox="([^"]+)"/)?.[1] || '0 0 512 509.84';
    return {
        photoUri: `data:image/webp;base64,${photoBuf.toString('base64')}`,
        iconUri: `data:image/png;base64,${iconBuf.toString('base64')}`,
        cleanLinkIcon: `<svg viewBox="${cleanLinkBox}" fill="currentColor" aria-hidden="true"><path d="${cleanLinkPath}"/></svg>`
    };
}

function renderHtml(copy, assets) {
    const largeFeatureIcons = [assets.cleanLinkIcon, copyTextIcon(1.8), downloadIcon(1.85)];
    const isZh = copy.lang === 'zh-Hant';

    return `<!doctype html>
<html lang="${copy.lang}">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    overflow: hidden;
    background: #faf8f5;
    color: #252330;
    font-family: "Noto Sans TC", "Segoe UI Variable", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    text-rendering: geometricPrecision;
  }

  .canvas {
    position: relative;
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    display: grid;
    grid-template-columns: 1fr 500px;
    align-items: center;
    gap: 48px;
    padding: 46px 52px 46px 68px;
    background:
      radial-gradient(660px 560px at 84% 52%, rgba(83, 84, 112, 0.115) 0%, rgba(196, 68, 26, 0.045) 48%, transparent 74%),
      radial-gradient(540px 420px at 10% 94%, rgba(236, 229, 226, 0.72) 0%, transparent 72%),
      #faf8f5;
  }

  .canvas::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(83, 84, 112, 0.16) 1.2px, transparent 1.2px);
    background-size: 20px 20px;
    mask-image: radial-gradient(470px 390px at 78% 52%, rgba(0, 0, 0, 0.72) 0%, transparent 74%);
    -webkit-mask-image: radial-gradient(470px 390px at 78% 52%, rgba(0, 0, 0, 0.72) 0%, transparent 74%);
    pointer-events: none;
  }

  .left {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 40px;
    height: 536px;
  }

  .brand-row {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .brand-icon {
    width: 66px;
    height: 66px;
    border-radius: 16px;
    box-shadow: 0 10px 22px -8px rgba(37, 35, 48, 0.44);
    display: block;
    flex-shrink: 0;
  }

  .brand-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .brand-name {
    font-size: 32px;
    font-weight: 800;
    line-height: 1.08;
    letter-spacing: -0.028em;
    color: #252330;
  }

  .kicker {
    font-size: ${isZh ? '17.5px' : '16.5px'};
    font-weight: 600;
    letter-spacing: ${isZh ? '0.02em' : '-0.005em'};
    color: #625e68;
  }

  .hero-block {
    margin: 0;
  }

  h1 {
    font-size: ${isZh ? '72px' : '62px'};
    font-weight: 800;
    line-height: ${isZh ? '1.15' : '1.10'};
    letter-spacing: ${isZh ? '-0.035em' : '-0.038em'};
    color: #252330;
    font-feature-settings: "palt" 1;
  }

  h1 .line { display: block; white-space: nowrap; }
  h1 .period { color: #c4441a; }

  .features {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }

  .feature-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 28px 12px 24px;
    border-radius: 22px;
    background: #ffffff;
    border: 1px solid #e2dbdc;
    box-shadow:
      0 12px 26px -16px rgba(37, 35, 48, 0.24),
      0 2px 6px -2px rgba(37, 35, 48, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.96);
  }

  .feature-icon {
    width: 54px;
    height: 54px;
    display: grid;
    place-items: center;
    color: #c4441a;
    flex-shrink: 0;
  }

  .feature-icon svg {
    width: 50px;
    height: 50px;
    display: block;
  }

  .feature-label {
    font-size: ${isZh ? '16.5px' : '15px'};
    font-weight: 600;
    line-height: 1.32;
    letter-spacing: ${isZh ? '0em' : '-0.01em'};
    color: #5c5864;
    text-align: center;
    text-wrap: balance;
    min-height: ${isZh ? 'auto' : '40px'};
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .stage {
    position: relative;
    z-index: 2;
    width: 500px;
    height: 536px;
    display: flex;
    flex-direction: column;
    padding: 24px;
    border-radius: 38px;
    background: linear-gradient(160deg, #5c5d7b 0%, #4e4f6b 54%, #454660 100%);
    box-shadow:
      inset 0 0 0 8px #3d3e58,
      inset 0 0 0 9.5px rgba(255, 255, 255, 0.11),
      0 38px 72px -26px rgba(37, 35, 48, 0.38),
      0 14px 28px -14px rgba(61, 62, 88, 0.28);
  }

  .post {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    border-radius: 22px;
    padding: 18px 18px 14px;
    color: #252330;
    box-shadow:
      0 24px 44px -18px rgba(10, 10, 22, 0.56),
      0 2px 8px -2px rgba(10, 10, 22, 0.18);
  }

  .byline {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  .avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #515774;
    display: grid;
    place-items: center;
    font-size: 19px;
    line-height: 1;
    flex-shrink: 0;
  }

  .author-meta {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .author-meta strong {
    font-size: 15.5px;
    font-weight: 700;
    color: #1c1a24;
  }

  .author-meta small {
    font-size: 13px;
    font-weight: 500;
    color: #7c7885;
  }

  .post-text {
    margin: 10px 0 12px;
    font-size: ${isZh ? '15px' : '14px'};
    line-height: 1.48;
    font-weight: 500;
    color: #252330;
    flex-shrink: 0;
  }

  .post-media {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    border-radius: 14px;
    overflow: hidden;
    background: #e9e4df;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
  }

  .post-media img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 40% 79%;
    transform: scale(1.07);
    transform-origin: 40% 82%;
    display: block;
  }

  .hover-dl {
    position: absolute;
    left: 11px;
    top: 11px;
    width: 33px;
    height: 33px;
    border-radius: 50%;
    background: rgba(24, 24, 30, 0.82);
    color: #ffffff;
    display: grid;
    place-items: center;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.30), inset 0 0 0 1px rgba(255, 255, 255, 0.18);
  }

  .hover-dl svg {
    width: 17px;
    height: 17px;
    display: block;
  }

  .toolbar {
    margin-top: 13px;
    flex-shrink: 0;
    display: grid;
    grid-template-columns: 4fr 3fr;
    grid-template-rows: auto auto;
    column-gap: 6px;
    row-gap: 6px;
    align-items: center;
  }

  .native-actions {
    grid-column: 1;
    grid-row: 1;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    place-items: center;
    color: #9e9aa6;
  }

  .native-actions svg {
    width: 21px;
    height: 21px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.85;
    stroke-linecap: round;
    stroke-linejoin: round;
    display: block;
  }

  .plugin-pill {
    grid-column: 2;
    grid-row: 1;
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    place-items: center;
    padding: 9px 6px;
    border-radius: 14px;
    background: #fff3ee;
    border: 2px solid #c4441a;
    color: #b53a12;
    box-shadow: 0 8px 18px -8px rgba(196, 68, 26, 0.46);
  }

  .plugin-pill svg {
    width: 22px;
    height: 22px;
    display: block;
  }

  .tool-legend {
    grid-column: 2;
    grid-row: 2;
    justify-self: center;
    font-size: 12px;
    font-weight: 700;
    color: #c4441a;
    letter-spacing: ${isZh ? '0.03em' : '0.01em'};
    white-space: nowrap;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .tool-legend::before,
  .tool-legend::after {
    content: '';
    width: 12px;
    height: 1.5px;
    background: rgba(196, 68, 26, 0.42);
    border-radius: 2px;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="left">
      <div class="brand-row">
        <img class="brand-icon" src="${assets.iconUri}" alt="">
        <div class="brand-meta">
          <span class="brand-name">Threads Plugin</span>
          <p class="kicker">${escapeHtml(copy.kicker)}</p>
        </div>
      </div>

      <div class="hero-block">
        <h1>
          <span class="line">${escapeHtml(copy.lines[0])}</span>
          <span class="line">${escapeHtml(copy.lines[1])}<span class="period">${escapeHtml(copy.period)}</span></span>
        </h1>
      </div>

      <div class="features">
        ${copy.features.map((label, index) => `
          <div class="feature-card">
            <div class="feature-icon">${largeFeatureIcons[index]}</div>
            <span class="feature-label">${escapeHtml(label)}</span>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="stage">
      <article class="post">
        <header class="byline">
          <span class="avatar">🐈</span>
          <div class="author-meta">
            <strong>cat.on.leave</strong>
            <small>${escapeHtml(copy.postTime)}</small>
          </div>
        </header>

        <p class="post-text">${escapeHtml(copy.postText)}</p>

        <div class="post-media">
          <img src="${assets.photoUri}" alt="">
          <div class="hover-dl">${downloadIcon(2.1)}</div>
        </div>

        <div class="toolbar">
          <div class="native-actions">
            <svg viewBox="0 0 24 24"><path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0L12 6l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.3a5.5 5.5 0 0 0 0-7.8Z"/></svg>
            <svg viewBox="0 0 24 24"><path d="M20 16.5 21 21l-4.7-1.2A9 9 0 1 1 20 16.5Z"/></svg>
            <svg viewBox="0 0 24 24"><path d="M3 4v5h5M3.5 9a9 9 0 0 1 16.8-1M21 20v-5h-5m4.5 0a9 9 0 0 1-16.8 1"/></svg>
            <svg viewBox="0 0 24 24"><path d="M21 3 3 10.5l7.3 2.7L14 21l7-18Zm-10.7 10.2L21 3"/></svg>
          </div>
          <div class="plugin-pill">
            ${assets.cleanLinkIcon}
            ${copyTextIcon(2.15)}
            ${downloadIcon(2.2)}
          </div>
          <div class="tool-legend">${escapeHtml(copy.toolLegend)}</div>
        </div>
      </article>
    </div>
  </div>
</body>
</html>`;
}

export async function buildOgImages() {
    const assets = await loadAssets();
    const browser = await chromium.launch();
    try {
        const context = await browser.newContext({
            viewport: { width: WIDTH, height: HEIGHT },
            deviceScaleFactor: 2
        });
        const page = await context.newPage();
        for (const copy of Object.values(COPY)) {
            await page.setContent(renderHtml(copy, assets), { waitUntil: 'load' });
            await page.evaluate(() => document.fonts.ready);
            const png = await page.screenshot({ type: 'png' });
            const jpeg = await sharp(png)
                .resize(WIDTH, HEIGHT, { kernel: sharp.kernel.lanczos3 })
                .jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: '4:4:4' })
                .toBuffer();
            await writeFile(resolve(ASSETS, copy.output), jpeg);
        }
    } finally {
        await browser.close();
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    await buildOgImages();
    console.log('Built og-zh.jpg and og-en.jpg in docs/landing/store-assets.');
}
