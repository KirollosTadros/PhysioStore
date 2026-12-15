// Renders all sample images into one contact sheet for visual review.
import { chromium } from "playwright";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = join(process.cwd(), "public", "samples");
const outPng = process.argv[2];
const files = readdirSync(dir).filter((f) => f.endsWith(".svg"));
const htmlPath = join(dir, "..", "..", ".contact-sheet.html");
writeFileSync(htmlPath, `<body style="margin:0;display:grid;grid-template-columns:repeat(5,240px);gap:6px;background:#888">${files.map((f) => `<div><img src="public/samples/${f}" width=240 height=240><div style="font:10px sans-serif;color:#fff">${f}</div></div>`).join("")}</body>`);
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1230, height: 800 } });
await p.goto("file://" + htmlPath); await p.waitForTimeout(300);
await p.screenshot({ path: outPng, fullPage: true });
await b.close();
