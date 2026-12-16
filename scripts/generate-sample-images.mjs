// Generates placeholder product renders for the sample catalogue.
// They are illustrations, not photos; the client replaces them with real,
// licensed product photography (section 10, "Product images").
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = join(process.cwd(), "public", "samples");
mkdirSync(out, { recursive: true });

const defs = `
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FBFCFE"/><stop offset="1" stop-color="#EEF2F7"/>
  </linearGradient>
  <radialGradient id="floor" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#0F1C2E" stop-opacity="0.22"/><stop offset="1" stop-color="#0F1C2E" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="shell" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCE3EC"/>
  </linearGradient>
  <linearGradient id="shellSide" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#C9D2DE"/><stop offset="1" stop-color="#E6EBF2"/>
  </linearGradient>
  <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#173A66"/><stop offset="1" stop-color="#0C2340"/>
  </linearGradient>
  <linearGradient id="teal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2F6DB5"/><stop offset="1" stop-color="#1D4E89"/>
  </linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#B9C2CE"/><stop offset="0.45" stop-color="#F4F6F9"/><stop offset="1" stop-color="#A9B3C0"/>
  </linearGradient>
  <linearGradient id="fabric" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3B4554"/><stop offset="1" stop-color="#1F2733"/>
  </linearGradient>
  <linearGradient id="foam" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#F3F1EC"/><stop offset="1" stop-color="#D9D5CB"/>
  </linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>`;

const frame = (body, floorY = 640, floorW = 520) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="1200" height="1200">
${defs}
<rect width="800" height="800" fill="url(#bg)"/>
<ellipse cx="400" cy="${floorY}" rx="${floorW / 2}" ry="34" fill="url(#floor)"/>
${body}
</svg>`;

const screenLines = (x, y, w) => `
  <rect x="${x}" y="${y}" width="${w * 0.42}" height="10" rx="5" fill="#7FB2E5" opacity="0.9"/>
  <rect x="${x}" y="${y + 22}" width="${w * 0.7}" height="7" rx="3.5" fill="#8FA7C4" opacity="0.55"/>
  <rect x="${x}" y="${y + 38}" width="${w * 0.55}" height="7" rx="3.5" fill="#8FA7C4" opacity="0.4"/>`;

const images = {
  // Handheld TENS unit with two leads and pads
  "kinetra-duo-tens-ems": frame(`
  <path d="M470 430 C 560 470, 560 560, 600 580" stroke="#2B3442" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M470 470 C 520 540, 470 600, 520 625" stroke="#2B3442" stroke-width="7" fill="none" stroke-linecap="round"/>
  <rect x="560" y="560" width="120" height="80" rx="18" fill="#EAEFF5" stroke="#C3CCD8" stroke-width="3" transform="rotate(-8 620 600)"/>
  <rect x="455" y="600" width="120" height="80" rx="18" fill="#EAEFF5" stroke="#C3CCD8" stroke-width="3" transform="rotate(6 515 640)"/>
  <rect x="250" y="190" width="240" height="400" rx="56" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
  <rect x="282" y="232" width="176" height="128" rx="18" fill="url(#screen)"/>
  ${screenLines(302, 256, 140)}
  <text x="302" y="345" font-family="IBM Plex Sans, sans-serif" font-size="30" font-weight="600" fill="#7FB2E5">24</text>
  <circle cx="370" cy="450" r="54" fill="#F2F5F9" stroke="#C7D0DC" stroke-width="3"/>
  <circle cx="370" cy="450" r="24" fill="url(#teal)"/>
  <rect x="300" y="525" width="40" height="18" rx="9" fill="#C9D2DE"/><rect x="400" y="525" width="40" height="18" rx="9" fill="#C9D2DE"/>
  <rect x="250" y="190" width="240" height="400" rx="56" fill="url(#glass)"/>`, 640, 560),

  // Tabletop interferential console
  "medora-if4-interferential": frame(`
  <path d="M170 600 L 230 330 L 600 330 L 650 600 Z" fill="url(#shellSide)"/>
  <path d="M150 600 L 650 600 L 650 630 L 150 630 Z" fill="#C3CCD9"/>
  <path d="M210 300 L 590 300 L 640 590 L 160 590 Z" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
  <path d="M250 330 L 550 330 L 570 470 L 230 470 Z" fill="url(#screen)"/>
  <rect x="270" y="355" width="70" height="40" rx="8" fill="#1D4E89" opacity="0.8"/>
  <rect x="350" y="355" width="70" height="40" rx="8" fill="#1E4472"/>
  <rect x="430" y="355" width="70" height="40" rx="8" fill="#1E4472"/>
  <path d="M265 440 Q 300 410 335 440 T 405 440 T 475 440 T 545 440" stroke="#7FB2E5" stroke-width="5" fill="none"/>
  <circle cx="260" cy="530" r="30" fill="#F2F5F9" stroke="#C7D0DC" stroke-width="3"/><circle cx="260" cy="530" r="12" fill="url(#teal)"/>
  <circle cx="540" cy="530" r="30" fill="#F2F5F9" stroke="#C7D0DC" stroke-width="3"/><circle cx="540" cy="530" r="12" fill="url(#teal)"/>
  <rect x="330" y="515" width="140" height="30" rx="15" fill="#E3E8EF"/>
  <circle cx="355" cy="530" r="6" fill="#1D4E89"/><circle cx="385" cy="530" r="6" fill="#9FAEC2"/><circle cx="415" cy="530" r="6" fill="#9FAEC2"/><circle cx="445" cy="530" r="6" fill="#9FAEC2"/>`, 625, 600),

  // Ultrasound console with handheld transducer
  "medora-sonic-3-ultrasound": frame(`
  <path d="M520 470 C 640 470, 660 560, 600 600" stroke="#2B3442" stroke-width="8" fill="none" stroke-linecap="round"/>
  <rect x="150" y="380" width="380" height="230" rx="30" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
  <rect x="180" y="410" width="200" height="120" rx="14" fill="url(#screen)"/>
  ${screenLines(200, 432, 160)}
  <text x="200" y="515" font-family="IBM Plex Sans, sans-serif" font-size="24" font-weight="600" fill="#7FB2E5">3 MHz</text>
  <circle cx="455" cy="470" r="42" fill="#F2F5F9" stroke="#C7D0DC" stroke-width="3"/><circle cx="455" cy="470" r="18" fill="url(#teal)"/>
  <rect x="190" y="555" width="60" height="22" rx="11" fill="#C9D2DE"/><rect x="265" y="555" width="60" height="22" rx="11" fill="#C9D2DE"/><rect x="340" y="555" width="60" height="22" rx="11" fill="#1D4E89"/>
  <g transform="rotate(-28 560 330)">
    <rect x="520" y="200" width="80" height="230" rx="34" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
    <rect x="512" y="180" width="96" height="46" rx="14" fill="url(#steel)" stroke="#A9B3C0" stroke-width="2"/>
    <rect x="545" y="270" width="30" height="8" rx="4" fill="#1D4E89"/>
  </g>`, 630, 560),

  // Handheld home ultrasound wand
  "kinetra-sonohome-portable": frame(`
  <g transform="rotate(-35 400 400)">
    <rect x="345" y="170" width="110" height="420" rx="55" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
    <rect x="330" y="140" width="140" height="70" rx="22" fill="url(#steel)" stroke="#A9B3C0" stroke-width="2"/>
    <rect x="372" y="280" width="56" height="86" rx="12" fill="url(#screen)"/>
    <rect x="384" y="300" width="32" height="8" rx="4" fill="#7FB2E5"/>
    <rect x="384" y="318" width="24" height="6" rx="3" fill="#8FA7C4" opacity="0.6"/>
    <circle cx="400" cy="420" r="20" fill="url(#teal)"/>
    <rect x="388" y="470" width="24" height="60" rx="12" fill="#DCE3EC"/>
  </g>`, 640, 420),

  // Laser cart with articulated arm
  "lumora-hil-12-laser": frame(`
  <rect x="300" y="300" width="200" height="300" rx="26" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
  <rect x="280" y="590" width="240" height="26" rx="13" fill="#B7C1CE"/>
  <circle cx="310" cy="628" r="16" fill="#2B3442"/><circle cx="490" cy="628" r="16" fill="#2B3442"/>
  <rect x="320" y="200" width="160" height="110" rx="14" fill="url(#screen)" stroke="#C7D0DC" stroke-width="3"/>
  ${screenLines(338, 222, 124)}
  <rect x="335" y="360" width="130" height="10" rx="5" fill="url(#teal)"/>
  <circle cx="400" cy="440" r="34" fill="#F2F5F9" stroke="#C7D0DC" stroke-width="3"/><circle cx="400" cy="440" r="13" fill="#E0484B"/>
  <path d="M480 330 L 590 250 L 640 330" stroke="#A9B3C0" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="590" cy="250" r="14" fill="#8C96A4"/>
  <rect x="615" y="320" width="50" height="110" rx="20" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3" transform="rotate(-12 640 375)"/>
  <rect x="628" y="418" width="24" height="26" rx="6" fill="#1D4E89" transform="rotate(-12 640 375)"/>`, 640, 480),

  // Low-level laser pen
  "lumora-lllt-handheld": frame(`
  <g transform="rotate(-40 400 400)">
    <rect x="370" y="150" width="60" height="460" rx="30" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
    <path d="M370 560 L 430 560 L 415 640 L 385 640 Z" fill="url(#steel)" stroke="#A9B3C0" stroke-width="2"/>
    <circle cx="400" cy="645" r="8" fill="#E0484B"/>
    <rect x="382" y="230" width="36" height="110" rx="10" fill="url(#screen)"/>
    <rect x="390" y="250" width="20" height="6" rx="3" fill="#7FB2E5"/>
    <circle cx="400" cy="390" r="15" fill="url(#teal)"/>
    <rect x="388" y="430" width="24" height="70" rx="12" fill="#DCE3EC"/>
  </g>`, 600, 380),

  // Stainless hot pack heating tank
  "thermacore-hydrocollator-8": frame(`
  <rect x="200" y="300" width="400" height="300" rx="20" fill="url(#steel)" stroke="#A3ADBA" stroke-width="3"/>
  <rect x="190" y="270" width="420" height="44" rx="12" fill="url(#steel)" stroke="#A3ADBA" stroke-width="3"/>
  <rect x="350" y="250" width="100" height="24" rx="12" fill="#8C96A4"/>
  <rect x="230" y="360" width="150" height="80" rx="12" fill="url(#screen)"/>
  <text x="250" y="414" font-family="IBM Plex Sans, sans-serif" font-size="34" font-weight="600" fill="#C9973F">72°</text>
  <circle cx="470" cy="400" r="22" fill="#F2F5F9" stroke="#A3ADBA" stroke-width="3"/>
  <circle cx="540" cy="400" r="22" fill="#F2F5F9" stroke="#A3ADBA" stroke-width="3"/>
  <rect x="200" y="600" width="400" height="18" rx="6" fill="#8C96A4"/>
  <rect x="215" y="616" width="40" height="20" rx="4" fill="#5F6877"/><rect x="545" y="616" width="40" height="20" rx="4" fill="#5F6877"/>`, 640, 520),

  // Hinged knee brace
  "ortholine-hinged-knee-brace": frame(`
  <path d="M300 160 C 300 140, 500 140, 500 160 L 520 380 C 520 400, 280 400, 280 380 Z" fill="url(#fabric)"/>
  <path d="M290 420 C 290 400, 510 400, 510 420 L 490 640 C 490 660, 310 660, 310 640 Z" fill="url(#fabric)"/>
  <ellipse cx="400" cy="400" rx="78" ry="56" fill="#2A3340" stroke="#566179" stroke-width="4"/>
  <ellipse cx="400" cy="400" rx="44" ry="30" fill="#1A202B"/>
  <rect x="268" y="210" width="22" height="380" rx="10" fill="url(#steel)"/>
  <rect x="510" y="210" width="22" height="380" rx="10" fill="url(#steel)"/>
  <circle cx="279" cy="400" r="26" fill="url(#steel)" stroke="#8C96A4" stroke-width="3"/><circle cx="279" cy="400" r="8" fill="#1D4E89"/>
  <circle cx="521" cy="400" r="26" fill="url(#steel)" stroke="#8C96A4" stroke-width="3"/><circle cx="521" cy="400" r="8" fill="#1D4E89"/>
  <rect x="285" y="230" width="230" height="34" rx="8" fill="#1D4E89"/>
  <rect x="295" y="540" width="210" height="34" rx="8" fill="#1D4E89"/>`, 680, 360),

  // Lumbar support belt
  "ortholine-lumbar-support": frame(`
  <path d="M140 360 C 260 300, 540 300, 660 360 L 660 520 C 540 470, 260 470, 140 520 Z" fill="url(#fabric)"/>
  <path d="M300 330 L 300 485 M360 322 L 360 478 M440 322 L 440 478 M500 330 L 500 485" stroke="#566179" stroke-width="10" stroke-linecap="round"/>
  <path d="M140 380 C 240 350, 330 360, 400 400 C 470 360, 560 350, 660 380 L 660 430 C 560 400, 470 410, 400 450 C 330 410, 240 400, 140 430 Z" fill="#1D4E89" opacity="0.95"/>
  <rect x="120" y="355" width="60" height="170" rx="16" fill="#2A3340"/>
  <rect x="620" y="355" width="60" height="170" rx="16" fill="#2A3340"/>`, 600, 600),

  // Wrist splint
  "ortholine-wrist-splint": frame(`
  <path d="M300 640 L 290 360 C 290 300, 330 240, 380 230 L 470 220 C 520 215, 540 250, 530 300 L 510 640 Z" fill="url(#fabric)"/>
  <path d="M470 220 C 520 200, 560 230, 555 270 L 530 300" fill="#2A3340"/>
  <rect x="385" y="250" width="34" height="380" rx="14" fill="url(#steel)" opacity="0.9"/>
  <rect x="285" y="320" width="235" height="30" rx="8" fill="#1D4E89"/>
  <rect x="290" y="440" width="225" height="30" rx="8" fill="#1D4E89"/>
  <rect x="295" y="560" width="220" height="30" rx="8" fill="#1D4E89"/>`, 660, 300),

  // Soft cervical collar
  "ortholine-soft-cervical-collar": frame(`
  <ellipse cx="400" cy="470" rx="250" ry="120" fill="#CFCABF"/>
  <ellipse cx="400" cy="400" rx="250" ry="120" fill="url(#foam)" stroke="#C2BCAF" stroke-width="3"/>
  <ellipse cx="400" cy="400" rx="170" ry="72" fill="#C9C3B6"/>
  <path d="M150 400 L 150 470 C 150 540, 650 540, 650 470 L 650 400 C 650 470, 150 470, 150 400 Z" fill="url(#foam)" stroke="#C2BCAF" stroke-width="3"/>
  <rect x="370" y="455" width="60" height="70" rx="10" fill="#1D4E89"/>`, 600, 540),

  // Ankle stirrup brace
  "ortholine-ankle-stirrup": frame(`
  <path d="M270 200 C 260 180, 330 170, 340 200 L 360 560 C 360 610, 300 620, 280 580 Z" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
  <path d="M530 200 C 540 180, 470 170, 460 200 L 440 560 C 440 610, 500 620, 520 580 Z" fill="url(#shell)" stroke="#C7D0DC" stroke-width="3"/>
  <path d="M290 230 L 330 230 L 345 520 L 300 520 Z" fill="#E5EDF7"/>
  <path d="M510 230 L 470 230 L 455 520 L 500 520 Z" fill="#E5EDF7"/>
  <path d="M290 590 C 330 640, 470 640, 510 590 L 500 570 C 460 600, 340 600, 300 570 Z" fill="#B7C1CE"/>
  <rect x="300" y="300" width="200" height="30" rx="8" fill="#1D4E89"/>
  <rect x="300" y="420" width="200" height="30" rx="8" fill="#1D4E89"/>`, 650, 360),

  // Resistance bands set
  "vitalis-resistance-band-set": frame(`
  <ellipse cx="400" cy="560" rx="240" ry="46" fill="none" stroke="#2D5F9A" stroke-width="26"/>
  <ellipse cx="400" cy="500" rx="225" ry="44" fill="none" stroke="#4A84C4" stroke-width="26"/>
  <ellipse cx="400" cy="440" rx="210" ry="42" fill="none" stroke="#C9973F" stroke-width="26"/>
  <ellipse cx="400" cy="380" rx="195" ry="40" fill="none" stroke="#E07A5F" stroke-width="26"/>
  <ellipse cx="400" cy="320" rx="180" ry="38" fill="none" stroke="#3D5A80" stroke-width="26"/>`, 620, 560),

  // Wobble balance board
  "vitalis-balance-board": frame(`
  <ellipse cx="400" cy="520" rx="130" ry="40" fill="#B7C1CE"/>
  <path d="M290 500 C 300 580, 500 580, 510 500 Z" fill="#9FAEC2"/>
  <ellipse cx="400" cy="440" rx="280" ry="92" fill="#173A66"/>
  <ellipse cx="400" cy="420" rx="280" ry="92" fill="url(#teal)"/>
  <ellipse cx="400" cy="420" rx="250" ry="78" fill="#2A3340"/>
  <g opacity="0.25" stroke="#ffffff" stroke-width="2">
    <path d="M200 400 L 600 400 M180 430 L 620 430 M210 370 L 590 370 M250 345 L 550 345 M250 470 L 550 470"/>
  </g>`, 610, 560),

  // Foam roller
  "vitalis-foam-roller-45": frame(`
  <path d="M220 330 L 580 330 C 640 330, 640 520, 580 520 L 220 520 Z" fill="url(#teal)"/>
  <ellipse cx="220" cy="425" rx="56" ry="95" fill="#2F6DB5" stroke="#1D4E89" stroke-width="4"/>
  <ellipse cx="220" cy="425" rx="36" ry="62" fill="#1D4E89"/>
  <g stroke="#14406F" stroke-width="10" stroke-linecap="round" opacity="0.6">
    <path d="M300 345 L 300 505 M360 345 L 360 505 M420 345 L 420 505 M480 345 L 480 505 M540 345 L 540 505"/>
  </g>`, 560, 560),
};

for (const [slug, svg] of Object.entries(images)) {
  writeFileSync(join(out, `${slug}.svg`), svg.trim() + "\n");
  // Second gallery view: a closer crop of the same render.
  const detail = svg.replace('viewBox="0 0 800 800"', 'viewBox="170 150 460 460"');
  writeFileSync(join(out, `${slug}-detail.svg`), detail.trim() + "\n");
}
console.log(`Wrote ${Object.keys(images).length} images to ${out}`);
