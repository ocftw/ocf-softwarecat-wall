// 留言檢查規則測試：node tools/test-moderation.js
const { check } = require('../js/moderation.js');

const shouldPass = [
  '謝謝 OCF 讓開源社群有個可以依靠的家！',
  '社群的幹部們辛苦了', '你們是社群骨幹，你們好棒', '樹幹很粗', '你好能幹', '幹嘛這麼厲害',
  '主幹道', '每天練三小時程式', '三小朋友都很喜歡', '我媽媽的支持', '感謝媽媽的鼓勵',
  '廢物利用很環保', '低能耗的伺服器', '體操他也很會', '節操很重要', '機車騎士也支持',
  '版本 v1.2 很棒', '圓周率 3.14', 'Node.js 社群加油', 'e.g. 開放資料', '每月捐 500 元',
  'COSCUP 2026 見', 'g0v 零時政府', 'I love open source', 'class 與 assignment',
  '在福岡 Fukuoka 交流', '開放文化基金會 OCF 加油', '王八公園?（無）', '主人說：OK',
  'The scunthorpe problem'
];
const shouldBlock = [
  ['https://example.com', 'link'], ['看 www.ocf.tw', 'link'], ['ocf.tw', 'link'], ['github . com/xx', 'link'],
  ['寫信到 abc@gmail.com', 'link'], ['example點com', 'link'], ['example dot com', 'link'], ['bit.ly/abc', 'link'],
  ['ｗｗｗ．ｅｘａｍｐｌｅ．ｃｏｍ', 'link'], ['h t t p s : / / x', 'link'],
  ['幹！', 'word'], ['幹 OCF', 'word'], ['幹你娘', 'word'], ['幹，你們', 'word'], ['靠北喔', 'word'],
  ['白 癡', 'word'], ['他媽的', 'word'], ['媽的好累', 'word'], ['三小啦', 'word'], ['你是廢物', 'word'],
  ['f.u.c.k', 'word'], ['FUCK', 'word'], ['ｆｕｃｋ', 'word'], ['shit happens', 'word'], ['ㄍㄢˋ', 'word'],
  ['機掰', 'word'], ['腦殘', 'word'], ['操你', 'word'], ['wtf', 'word']
];

let fail = 0;
for (const s of shouldPass) {
  const r = check(s);
  if (!r.ok) { fail++; console.log('誤擋 ✗', JSON.stringify(s), '→', r.reason, r.match); }
}
for (const [s, reason] of shouldBlock) {
  const r = check(s);
  if (r.ok || r.reason !== reason) { fail++; console.log('漏擋 ✗', JSON.stringify(s), '→', JSON.stringify(r)); }
}
console.log(`${shouldPass.length + shouldBlock.length - fail}/${shouldPass.length + shouldBlock.length} 通過`);
process.exit(fail ? 1 : 0);
