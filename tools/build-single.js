// 把網站打包成單一 HTML 片段（CSS、JS 全部內嵌），給 Claude Artifact 預覽用。
// 用法：node tools/build-single.js  → dist/ocf-catwall.html
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html');
const between = (a, b) => html.split(a)[1].split(b)[0];
const head = between('<!-- HEAD START -->', '<!-- HEAD END -->');
const body = between('<!-- BODY START -->', '<!-- BODY END -->');
const css = read('css/style.css');
// 預覽版打開原型測試控制，方便展示 0／2／49／50 則（正式網站維持關閉）
// 預覽版一律用示範模式（不連 Apps Script），在預覽裡試玩不會寫進正式試算表
const previewCfg = 'window.OCF_CONFIG.SHOW_PROTOTYPE_CONTROLS = true; window.OCF_CONFIG.ENDPOINT = \'\';';
const js = ['js/config.js'].map(read).concat([previewCfg], ['js/art.js', 'js/moderation.js', 'js/app.js', 'js/battle.js', 'js/game.js'].map(read)).join('\n;\n');
const out = head.trim() + '\n<style>\n' + css + '\n</style>\n' + body.trim() + '\n<script>\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>\n';
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'ocf-catwall.html'), out);
console.log('dist/ocf-catwall.html', (out.length / 1024).toFixed(1) + ' KB');
