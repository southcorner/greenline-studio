#!/usr/bin/env node
'use strict';
/* Builds the Greenline service quotation as an A4 PDF: services and numbers, no prices.
   Copy comes from the same files as the website (content.json, src/data/services.js, seo.json),
   so the quotation stays in step with the site.

   Usage:  node quotation/build-quotation.js [--client "Brand name"] [--ref GL-Q-0001]
                                             [--date 2026-12-07] [--out path/to/file.pdf]

   Needs Playwright with Chromium (npm i -D playwright). It is not a dependency of the site build. */
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const ROOT = path.join(HERE, '..');
const content = JSON.parse(fs.readFileSync(path.join(ROOT, 'content.json'), 'utf8'));
const SERVICES = require(path.join(ROOT, 'src/data/services.js'));
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo.json'), 'utf8')).site;
const H = content.home, S = content.services, A = content.about;

/* ── options ─────────────────────────────────────────────────────────────── */
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i > -1 ? args[i + 1] : undefined; };
const isoDate = opt('date') || new Date().toISOString().slice(0, 10);
const client = (opt('client') || '').trim();
const ref = opt('ref') || 'GL-Q-' + isoDate.replace(/-/g, '');
const slug = client.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const outFile = path.resolve(opt('out') || path.join(HERE, 'Greenline-Quotation' + (slug ? '-' + slug : '') + '.pdf'));
const dateLong = new Date(isoDate + 'T00:00:00Z')
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/* ── helpers ─────────────────────────────────────────────────────────────── */
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad = n => String(n).padStart(2, '0');
const b64 = p => fs.readFileSync(p).toString('base64');
const logoSrc = id => 'data:image/svg+xml;base64,' + b64(path.join(HERE, 'assets/logos', id + '.svg'));
const logo = (id, name) => `<img src="${logoSrc(id)}" alt="${esc(name)}">`;
const workSrc = file => 'data:image/webp;base64,' + b64(path.join(ROOT, 'static/work', file));
const ticks = items => `<ul class="ticks">${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
const host = site.base_url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/* ── platforms: the four we show a logo for, and what we do on each ──────── */
const PLATFORMS = [
  { id: 'google', name: 'Google', line: 'Search, Shopping and YouTube',
    does: ['SEO, schema & AI search optimisation', 'Search, Shopping & Performance Max', 'YouTube ads', 'Lead campaigns & conversion tracking'] },
  { id: 'meta', name: 'Meta', line: 'Ads, social and WhatsApp',
    does: ['Meta & Instagram ads', 'Creative testing & landing pages', 'Lead campaigns & CRM handoff', 'WhatsApp campaigns & automation'] },
  { id: 'amazon', name: 'Amazon', line: 'Marketplace management', does: SERVICES[3].bullets },
  { id: 'shopify', name: 'Shopify', line: 'Stores and storefronts', does: SERVICES[4].bullets },
];
const PLATFORM_NAME = Object.fromEntries(PLATFORMS.map(p => [p.id, p.name]));

/* per service, in site order: platform logos, then the other channels named in the site copy */
const CHANNELS = [
  { logos: ['google'], chips: ['ChatGPT', 'Gemini', 'Perplexity'] },
  { logos: ['google', 'meta'], chips: ['Instagram', 'YouTube'] },
  { logos: ['meta'], chips: ['Short-form video', 'Creators'] },
  { logos: ['amazon'], chips: ['Walmart', 'Flipkart'] },
  { logos: ['shopify'], chips: ['Shopify Plus', 'WooCommerce', 'Custom'] },
  { logos: [], chips: ['iOS', 'Android', 'App Store', 'Play Store'] },
  { logos: [], chips: ['Email', 'SMS', 'WhatsApp'] },
  { logos: ['google', 'meta'], chips: ['Landing pages', 'CRM'] },
  { logos: [], chips: ['CRM', 'WhatsApp', 'Email'] },
];

const TOTAL = SERVICES.length;
const CAPABILITIES = SERVICES.reduce((n, s) => n + s.bullets.length, 0);
const clients = [1, 2, 3, 4, 5, 6].map(i => H['tb_c' + i]).filter(Boolean);
/* this document carries no prices, so the one tier description that names a price is trimmed */
const tierDesc = i => S['tier' + i + '_desc'].replace(', timeline and price', ' and timeline');

/* ── page shell ──────────────────────────────────────────────────────────── */
const PAGES = 6;
function page(n, tone, body, cls) {
  return `<section class="page ${tone}${cls ? ' ' + cls : ''}">
  <header class="bar">
    <span class="logo"><i></i>greenline</span>
    <span class="bar-r">Quotation&ensp;${esc(ref)}</span>
    <div class="prog"><i style="width:${(n / PAGES * 100).toFixed(2)}%"></i></div>
  </header>
  <div class="body">${body}</div>
  <footer class="foot"><span>${esc(site.name)}</span><span>${esc(host)}&ensp;·&ensp;${esc(site.email)}</span><span>${pad(n)} / ${pad(PAGES)}</span></footer>
</section>`;
}

/* ── 01 cover ────────────────────────────────────────────────────────────── */
const cover = page(1, 'dark', `
    <div class="stack cover-top">
      <p class="eye">Quotation&ensp;·&ensp;Scope of services</p>
      <h1>${esc(H.hero_h1_before)}<span class="u">${esc(H.hero_h1_highlight)}</span></h1>
      <p class="lede big">${esc(H.hero_sub)}</p>
    </div>
    <div>
      <p class="eye gap">Platforms we work on</p>
      <div class="ptiles">${PLATFORMS.map(p => `
        <div class="ptile">${logo(p.id, p.name)}<div><b>${esc(p.name)}</b><span>${esc(p.line)}</span></div></div>`).join('')}
      </div>
      <dl class="meta">
        <div><dt>Quotation no.</dt><dd>${esc(ref)}</dd></div>
        <div><dt>Date</dt><dd>${esc(dateLong)}</dd></div>
        ${client
          ? `<div><dt>Prepared for</dt><dd>${esc(client)}</dd></div>`
          : `<div><dt>Scope</dt><dd>${TOTAL} services, ${CAPABILITIES} capabilities</dd></div>`}
        <div><dt>Prepared by</dt><dd>${esc(site.name)}</dd></div>
      </dl>
    </div>`, 'cover');

/* ── 02 who we are, numbers, platforms ───────────────────────────────────── */
const about = page(2, 'light', `
    <div class="split">
      <div class="stack">
        <p class="eye">Who we are</p>
        <h2>${esc(A.h1_before)}<span class="u">${esc(A.h1_highlight)}</span></h2>
      </div>
      <p class="lede">${esc(A.intro)}</p>
    </div>

    <p class="eye sec">${esc(H.nums_h2)}</p>
    <div class="nums">${[1, 2, 3, 4].map(i => `
      <div><b>${esc(H['num' + i + '_value'])}</b><span>${esc(H['num' + i + '_label'])}</span></div>`).join('')}
    </div>

    <p class="eye sec">Where we work for you</p>
    <div class="plats">${PLATFORMS.map(p => `
      <div class="plat">
        <div class="tile">${logo(p.id, p.name)}</div>
        <div>
          <h3>${esc(p.name)}</h3>
          <p class="sub">${esc(p.line)}</p>
          ${ticks(p.does)}
        </div>
      </div>`).join('')}
    </div>

    <p class="eye sec">${esc(A.why_h2)}</p>
    <div class="why">${[1, 2, 3, 4, 5].map(i => `
      <div><h4>${esc(A['pt' + i + '_title'])}</h4><p>${esc(A['pt' + i + '_desc'])}</p></div>`).join('')}
    </div>`);

/* ── 03 + 04 scope of services ───────────────────────────────────────────── */
function serviceRow(i) {
  const n = i + 1, ch = CHANNELS[i] || { logos: [], chips: [] };
  return `
      <div class="row">
        <span class="n">${pad(n)}</span>
        <div>
          <h3>${esc(H['svc' + n + '_title'])}</h3>
          <p class="tag">${esc(S['s' + n + '_h2'])}</p>
          <p class="desc">${esc(S['s' + n + '_body'])}</p>
        </div>
        ${ticks(SERVICES[i].bullets)}
        <div class="ch">
          ${ch.logos.length ? `<div class="ch-logos">${ch.logos.map(id => `<span class="tile sm">${logo(id, PLATFORM_NAME[id])}</span>`).join('')}</div>` : ''}
          <div class="chips">${ch.chips.map(c => `<span>${esc(c)}</span>`).join('')}</div>
        </div>
      </div>`;
}
const rowsHead = `
      <div class="row head"><span>No.</span><span>Service</span><span>What’s included</span><span>Platforms &amp; channels</span></div>`;
const FIRST = 4; /* services on the first scope page; the rest go on the second */
const scope1 = page(3, 'light', `
    <div class="split">
      <div class="stack">
        <p class="eye">Scope of services</p>
        <h2>${esc(H.services_h2)}</h2>
        <p class="lede">${esc(H.services_subline)}</p>
      </div>
      <div class="nums three">
        <div><b>${TOTAL}</b><span>Services</span></div>
        <div><b>${CAPABILITIES}</b><span>Capabilities included</span></div>
        <div><b>1</b><span>Accountable partner</span></div>
      </div>
    </div>
    <div class="rows">${rowsHead}${SERVICES.slice(0, FIRST).map((s, i) => serviceRow(i)).join('')}
    </div>`);
const scope2 = page(4, 'light', `
    <p class="eye">Scope of services, continued</p>
    <div class="rows tight">${rowsHead}${SERVICES.slice(FIRST).map((s, i) => serviceRow(i + FIRST)).join('')}
    </div>`);

/* ── 05 selected work ────────────────────────────────────────────────────── */
const shot = (file, alt) => `<div class="shot"><div class="dots"><i></i><i></i><i></i></div><img data-jpeg src="${workSrc(file)}" alt="${esc(alt)}"></div>`;
const caseCap = i => `
        <div class="cap">
          <div><h3>${esc(H['case' + i + '_client'])}</h3><p>${esc(H['case' + i + '_desc'])}</p></div>
          <b class="stat">${esc(H['case' + i + '_stat'])}</b>
        </div>`;
const work = page(5, 'dark', `
    <div class="stack">
      <p class="eye">Selected work</p>
      <h2>${esc(H.work_h2)}</h2>
    </div>
    <div class="case first">${shot('battalion.webp', H.case1_client + ' storefront')}${caseCap(1)}
    </div>
    <div class="case-row">
      <div class="case">${shot('katana.webp', H.case2_client + ' storefront')}${caseCap(2)}
      </div>
      <div class="case card">
        <p class="eye">${esc(H.case3_client)}</p>
        <b class="big">${esc(H.case3_stat.split(' ')[0])}</b>
        <span class="big-l">${esc(H.case3_stat.split(' ').slice(1).join(' '))}</span>
        <p>${esc(H.case3_desc)}</p>
      </div>
    </div>
    <div class="trust"><span>${esc(H.tb_label)}</span>${clients.map(c => `<b>${esc(c)}</b>`).join('')}</div>`);

/* ── 06 how we work, how we engage, acceptance ───────────────────────────── */
const signBox = who => `
      <div class="sign">
        <p class="eye">${esc(who)}</p>
        <div class="sl"><span>Name</span></div>
        <div class="sl tall"><span>Signature</span></div>
        <div class="sl"><span>Date</span></div>
      </div>`;
const close = page(6, 'light', `
    <div class="stack">
      <p class="eye">How we work</p>
      <h2>${esc(A.process_h2)}</h2>
    </div>
    <ol class="steps four">${[1, 2, 3, 4].map(i => `
      <li><span class="n">${pad(i)}</span><h3>${esc(A['proc' + i + '_title'])}</h3><p>${esc(A['proc' + i + '_desc'])}</p></li>`).join('')}
    </ol>

    <div class="stack sec">
      <p class="eye">How we engage</p>
      <h2>${esc(S.pricing_h2)}</h2>
    </div>
    <ol class="steps three cards">${[1, 2, 3].map(i => `
      <li><span class="n">${pad(i)}</span><h3>${esc(S['tier' + i + '_name'])}</h3><p>${esc(tierDesc(i))}</p></li>`).join('')}
    </ol>

    <p class="eye sec">Scope confirmed by</p>
    <div class="signs">${signBox('For ' + site.name)}${signBox(client ? 'For ' + client : 'For the client')}
    </div>

    <div class="end">
      <div class="stack">
        <h2>${esc(S.cta_h2)}</h2>
        <p class="lede">${esc(H.form_note)}.</p>
      </div>
      <div class="contact"><b>${esc(site.email)}</b><span>${esc(host)}</span></div>
    </div>
    <p class="fine">${PLATFORMS.map(p => p.name).join(', ').replace(/, ([^,]+)$/, ' and $1')} names and logos are trademarks of their respective owners, shown here to identify the platforms we work on.</p>`);

/* ── styles: the site’s system on paper — black and white, one green line ─── */
const font = (family, file, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${b64(path.join(HERE, 'assets/fonts', file + '-latin-' + weight + '-normal.woff2'))}) format('woff2')}`;
const css = `
${[400, 500, 600].map(w => font('Outfit', 'outfit', w)).join('\n')}
${[400, 500, 600].map(w => font('Inter', 'inter', w)).join('\n')}
@page{size:A4;margin:0}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font:400 9.5pt/1.5 'Inter',sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-font-smoothing:antialiased}
h1,h2,h3,h4,p,ul,ol,dl,dd{margin:0}
ul,ol{padding:0;list-style:none}
img{display:block}
:root{--mark:#0F3B2C;--line:#36E08B;--f:'Outfit',sans-serif;--t:'Inter',sans-serif}
.page{--bg:#FFFFFF;--fg:#0A0A0A;--mu:#6B6B6B;--ln:rgba(10,10,10,.14);--cd:#F4F4F2}
.page.dark{--bg:#0A0A0A;--fg:#FFFFFF;--mu:#A3A3A3;--ln:rgba(255,255,255,.18);--cd:#191919}
.page{position:relative;display:flex;flex-direction:column;width:210mm;height:297mm;padding:12mm 16mm 10mm;overflow:hidden;background:var(--bg);color:var(--fg);break-after:page}
.page:last-child{break-after:auto}

/* header with the line that fills as the document goes on, and the footer */
.bar{position:relative;display:flex;align-items:center;justify-content:space-between;padding-bottom:4.5mm}
.logo{display:inline-flex;align-items:center;gap:2.6mm;font:600 15pt/1 var(--f);letter-spacing:-.035em}
.logo i{position:relative;width:7.2mm;height:7.2mm;border-radius:2.2mm;background:var(--mark)}
.logo i::after{content:"";position:absolute;left:1.4mm;right:1.4mm;bottom:2.2mm;height:.7mm;border-radius:1mm;background:var(--line)}
.bar-r{font:500 8.5pt/1 var(--t);color:var(--mu)}
.prog{position:absolute;left:0;right:0;bottom:0;height:.45mm;background:var(--ln)}
.prog i{display:block;height:100%;background:var(--line)}
.body{flex:1;min-height:0;display:flex;flex-direction:column;padding-top:10mm}
.foot{display:flex;justify-content:space-between;gap:6mm;padding-top:3.5mm;border-top:1px solid var(--ln);font:400 7.5pt/1 var(--t);color:var(--mu)}

/* type */
.eye{font:500 8.5pt/1.2 var(--t);color:var(--mu)}
.eye.gap{margin-bottom:4mm}
.eye.sec,.stack.sec{margin-top:11mm}
.eye.sec{margin-bottom:4mm}
h1{font:500 54pt/.99 var(--f);letter-spacing:-.04em}
h2{font:500 25pt/1.04 var(--f);letter-spacing:-.04em;text-wrap:balance}
h3{font:500 12.5pt/1.15 var(--f);letter-spacing:-.03em}
h4{font:500 9.5pt/1.25 var(--f);letter-spacing:-.02em;text-wrap:balance}
.u{background:linear-gradient(var(--fg),var(--fg)) 0 96%/100% .08em no-repeat}
.lede{color:var(--mu);font-size:10.5pt;line-height:1.5}
.lede.big{max-width:125mm;color:var(--fg);font-size:14pt;line-height:1.4;letter-spacing:-.01em}
.stack{display:grid;gap:3.5mm;align-content:start;justify-items:start}
.split{display:grid;grid-template-columns:1fr 1fr;gap:10mm;align-items:end}
.ticks{display:grid;gap:1.7mm}
.ticks li{position:relative;padding-left:5.5mm;font-size:9pt;line-height:1.35}
.ticks li::before{content:"";position:absolute;left:0;top:.62em;width:3mm;height:.55mm;border-radius:1mm;background:var(--line)}

/* cover */
.cover .body{justify-content:space-between;padding-top:30mm}
.cover-top{gap:7mm}
.ptiles{display:grid;grid-template-columns:repeat(4,1fr);gap:3.5mm}
.ptile{display:flex;flex-direction:column;gap:7mm;padding:5mm;border-radius:4mm;background:#FFFFFF;color:#0A0A0A}
.ptile img{width:11mm;height:11mm;object-fit:contain;object-position:0 50%}
.ptile b{display:block;font:500 13pt/1.1 var(--f);letter-spacing:-.03em}
.ptile span{display:block;margin-top:1.2mm;font:400 7.5pt/1.3 var(--t);color:#6B6B6B}
.meta{display:grid;grid-template-columns:repeat(4,1fr);gap:0 3.5mm;margin-top:11mm;padding:4.5mm 0 6mm;border-top:1px solid var(--ln)}
.meta dt{font:500 7.5pt/1.2 var(--t);color:var(--mu)}
.meta dd{margin-top:1.6mm;font:500 10pt/1.3 var(--t)}

/* numbers */
.nums{display:grid;grid-template-columns:repeat(4,1fr);gap:0 6mm}
.nums.three{grid-template-columns:repeat(3,1fr)}
.nums div{padding-top:3.5mm;border-top:1px solid var(--fg)}
.nums b{display:block;font:500 31pt/1 var(--f);letter-spacing:-.045em}
.nums.three b{font-size:25pt}
.nums span{display:block;margin-top:2mm;font:400 8.5pt/1.3 var(--t);color:var(--mu)}

/* platform cards */
.tile{display:grid;place-items:center;width:15mm;height:15mm;border:1px solid var(--ln);border-radius:3.6mm;background:#FFFFFF}
.tile img{width:8.6mm;height:8.6mm;object-fit:contain}
.tile.sm{width:9.5mm;height:9.5mm;border-radius:2.4mm}
.tile.sm img{width:5.6mm;height:5.6mm}
.plats{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm}
.plat{display:grid;grid-template-columns:15mm 1fr;gap:4.5mm;padding:5mm;border-radius:4mm;background:var(--cd)}
.plat .sub{margin:1mm 0 3.2mm;font-size:8.5pt;color:var(--mu)}
.why{display:grid;grid-template-columns:repeat(5,1fr);gap:0 4.5mm}
.why div{padding-top:3mm;border-top:1px solid var(--ln)}
.why h4{min-height:2.5em}
.why p{margin-top:1.5mm;font-size:8pt;line-height:1.4;color:var(--mu)}

/* scope table */
.rows{flex:1;min-height:0;display:flex;flex-direction:column;margin-top:9mm}
.rows.tight{margin-top:4mm}
.row{flex:1 1 auto;display:grid;grid-template-columns:9mm 59mm 1fr 33mm;gap:0 5mm;align-items:start;padding:5.6mm 0;border-top:1px solid var(--ln)}
.row.head{flex:0 0 auto;padding:0 0 2.6mm;border-top:0;font:500 7.5pt/1.2 var(--t);color:var(--mu)}
.row.head+.row{border-top-color:var(--fg)}
.row .n{font:500 9pt/1.6 var(--t);color:var(--mu)}
.row .tag{margin-top:1.6mm;font:500 9pt/1.3 var(--t)}
.row .desc{margin-top:1.8mm;font-size:8.3pt;line-height:1.45;color:var(--mu)}
.ch-logos{display:flex;gap:1.6mm;margin-bottom:2.2mm}
.chips{display:flex;flex-wrap:wrap;gap:1.3mm}
.chips span{padding:1.1mm 2.2mm;border:1px solid var(--ln);border-radius:99mm;font:500 7pt/1.2 var(--t);color:var(--mu);white-space:nowrap}

/* work */
.shot{overflow:hidden;border:1px solid var(--ln);border-radius:3mm;background:var(--cd)}
.dots{display:flex;gap:1.2mm;padding:1.6mm 2.6mm}
.dots i{width:1.5mm;height:1.5mm;border-radius:50%;background:var(--mu);opacity:.55}
.shot img{width:100%;height:auto}
.case.first{margin-top:8mm}
.cap{display:flex;align-items:flex-end;justify-content:space-between;gap:6mm;margin-top:3.6mm}
.cap p{margin-top:1mm;font-size:8.8pt;color:var(--mu)}
.stat{padding-bottom:1mm;border-bottom:.7mm solid var(--line);font:500 13pt/1.1 var(--f);letter-spacing:-.03em;white-space:nowrap}
.case-row{display:grid;grid-template-columns:1fr 50mm;gap:5mm;margin-top:8mm;align-items:stretch}
.case.card{display:flex;flex-direction:column;padding:5mm;border-radius:3mm;background:var(--cd)}
.case.card .big{margin-top:auto;font:500 40pt/1 var(--f);letter-spacing:-.045em}
.case.card .big-l{margin-top:1.5mm;padding-bottom:2.2mm;border-bottom:.7mm solid var(--line);font:500 12pt/1.1 var(--f);letter-spacing:-.03em;align-self:flex-start}
.case.card p:last-child{margin-top:3.5mm;font-size:8.8pt;line-height:1.4;color:var(--mu)}
.trust{display:flex;flex-wrap:wrap;align-items:baseline;gap:2mm 7mm;margin-top:auto;padding:4.5mm 0 5mm;border-top:1px solid var(--ln)}
.trust span{font:500 8pt/1 var(--t);color:var(--mu)}
.trust b{font:500 12pt/1 var(--f);letter-spacing:-.03em}

/* steps, engagement, sign-off */
.steps{display:grid;gap:0 5mm;margin-top:6mm}
.steps.four{grid-template-columns:repeat(4,1fr)}
.steps.three{grid-template-columns:repeat(3,1fr)}
.steps li{padding-top:3.2mm;border-top:1px solid var(--fg)}
.steps .n{display:block;margin-bottom:2.4mm;font:500 8.5pt/1 var(--t);color:var(--mu)}
.steps p{margin-top:1.6mm;font-size:8.6pt;line-height:1.45;color:var(--mu)}
.steps.cards{gap:3.5mm}
.steps.cards li{padding:4.5mm;border:0;border-radius:3.5mm;background:var(--cd)}
.signs{display:grid;grid-template-columns:1fr 1fr;gap:10mm}
.sign{padding-top:3.2mm;border-top:1px solid var(--fg)}
.sign .eye{color:var(--fg)}
.sl{display:flex;align-items:flex-end;height:10.5mm;border-bottom:1px solid var(--ln)}
.sl.tall{height:18mm}
.sl span{padding-bottom:1.6mm;font:400 7.5pt/1 var(--t);color:var(--mu)}
.end{display:flex;align-items:flex-end;justify-content:space-between;gap:10mm;margin-top:auto;padding-top:9mm}
.end h2{max-width:95mm;font-size:21pt}
.contact{text-align:right;white-space:nowrap}
.contact b{display:block;padding-bottom:1.6mm;border-bottom:.7mm solid var(--line);font:500 13pt/1.1 var(--f);letter-spacing:-.03em}
.contact span{display:block;margin-top:2mm;font-size:9pt;color:var(--mu)}
.fine{margin:5mm 0 4mm;font-size:6.8pt;line-height:1.4;color:var(--mu)}
`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(site.short_name)} quotation ${esc(ref)}${client ? ' — ' + esc(client) : ''}</title>
<style>${css}</style>
</head>
<body>
${[cover, about, scope1, scope2, work, close].join('\n')}
</body>
</html>`;

/* ── render ──────────────────────────────────────────────────────────────── */
(async () => {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    const pg = await browser.newPage();
    await pg.setContent(html, { waitUntil: 'load' });
    const report = await pg.evaluate(async () => {
      await document.fonts.ready;
      /* screenshots are stored as WebP; re-encode as JPEG so the PDF embeds them compactly */
      for (const img of document.querySelectorAll('img[data-jpeg]')) {
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        img.src = c.toDataURL('image/jpeg', 0.88);
        await img.decode();
      }
      const fontsOk = ['500 12px Outfit', '600 12px Outfit', '400 12px Inter', '500 12px Inter'].every(f => document.fonts.check(f));
      const over = [...document.querySelectorAll('.page')].map((p, i) => {
        const b = p.querySelector('.body');
        return { page: i + 1, spare: Math.round((b.clientHeight - b.scrollHeight) * 25.4 / 96), over: b.scrollHeight - b.clientHeight > 1 || b.scrollWidth - b.clientWidth > 1 };
      });
      return { fontsOk, over, text: document.body.innerText };
    });
    if (!report.fontsOk) throw new Error('Brand fonts did not load.');
    const spilled = report.over.filter(o => o.over).map(o => o.page);
    if (spilled.length) throw new Error('Content overflows page ' + spilled.join(', ') + '.');
    if (/\bpric(e|es|ing)\b|₹|\bINR\b|\bUSD\b/i.test(report.text)) throw new Error('A price reference found its way into the quotation copy.');
    await pg.pdf({ path: outFile, format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log('Quotation written → ' + path.relative(process.cwd(), outFile) + '  (' + ref + ', ' + dateLong + (client ? ', for ' + client : '') + ')');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error('Quotation build failed: ' + e.message); process.exit(1); });
