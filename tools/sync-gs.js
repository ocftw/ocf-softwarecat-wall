// 把 js/moderation.js 複製進 apps-script/Code.gs 的標記區塊，讓前後端用同一份網址與髒話規則。
// 修改 js/moderation.js 後執行：node tools/sync-gs.js，再把 Code.gs 貼回 Apps Script 並重新部署。
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const gsPath = path.join(root, 'apps-script', 'Code.gs');
const mod = fs.readFileSync(path.join(root, 'js', 'moderation.js'), 'utf8').trim();
const START = '/* ===== MODERATION START（由 tools/sync-gs.js 從 js/moderation.js 產生，請勿直接修改） ===== */';
const END = '/* ===== MODERATION END ===== */';
let gs = fs.readFileSync(gsPath, 'utf8');
const block = START + '\n' + mod + '\n' + END;
if (gs.includes(START)) {
  gs = gs.slice(0, gs.indexOf(START)) + block + gs.slice(gs.indexOf(END) + END.length);
} else {
  gs = gs.replace('/* ---------- 工具 ---------- */', block + '\n\n/* ---------- 工具 ---------- */');
}
fs.writeFileSync(gsPath, gs);
console.log('Code.gs synced with js/moderation.js');
