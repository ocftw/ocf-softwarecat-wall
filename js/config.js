/*
 * 軟體貓戰隊｜網站設定
 * 上線前只需要改這個檔案。
 */
window.OCF_CONFIG = {
  // Google Apps Script Web App 網址（部署後取得，結尾是 /exec）。
  // 留空時網站會使用本機示範留言與 localStorage，不會送出任何資料。
  ENDPOINT: 'https://script.google.com/macros/s/AKfycbyiWne9tbFjAMe0ChK8EorDPWBOmasshpsZBUbSRhw-VKQcFZ7B8ncay3a7Wqrm5RKU/exec',

  // 作戰牆的目標張數（已核准留言）；game-mode 分支的大戰動畫不再受這個數字限制
  GOAL: 50,

  // 原型測試控制（切換 0／2／49／50／63 則、模擬投稿失敗）。正式網站關閉。
  // 需要測試時，在網址後加上 ?proto=1 臨時打開。
  SHOW_PROTOTYPE_CONTROLS: false,

  // 示範模式預設顯示幾則留言
  DEMO_COUNT: 2,

  // 兩次投稿之間的冷卻秒數
  COOLDOWN_SECONDS: 60,

  MESSAGE_MAX: 120,
  NAME_MAX: 24
};
