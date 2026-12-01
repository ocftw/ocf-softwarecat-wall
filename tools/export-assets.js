// 匯出不在 PSD 裡的場景素材（怪獸、打字機、相機、城市）為獨立 SVG，並產生素材預覽頁。
// 五位角色與自拍照來自 PSD，請用 tools/export-psd.py 匯出。
// 用法：node tools/export-assets.js
const fs = require('fs');
const path = require('path');
const art = require('../js/art.js');
const out = path.join(__dirname, '..', 'assets');
fs.mkdirSync(out, { recursive: true });
const head = '<?xml version="1.0" encoding="UTF-8"?>\n';
fs.writeFileSync(path.join(out, 'monster.svg'), head + art.monsterSVG());
fs.writeFileSync(path.join(out, 'typewriter.svg'), head + art.typewriterSVG());
fs.writeFileSync(path.join(out, 'camera.svg'), head + art.cameraSVG());
fs.writeFileSync(path.join(out, 'city.svg'), head + art.citySVG());
// 預覽頁
const files = []
  .concat(art.CATS.map(c => `characters/${c.id}.webp`))
  .concat(art.CATS.map(c => `selfies/${c.id}.webp`))
  .concat(['monster.svg', 'typewriter.svg', 'camera.svg', 'city.svg']);
let html = '<!doctype html><meta charset="utf-8"><title>素材預覽</title><body style="background:#1b1440;display:flex;flex-wrap:wrap;gap:12px;padding:12px">';
files.forEach(f => {
  html += `<figure style="margin:0;background:#2c2266;padding:6px"><img src="${f}" style="width:220px;height:220px;object-fit:contain"><figcaption style="color:#fff;font:12px sans-serif">${f}</figcaption></figure>`;
});
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('exported scene SVGs + preview page');
