'use client';

import { Rv } from './reveal';

/** 「值不值得」費用比較。目前隱藏、沒有頁面引用；恢復時在 page.tsx 的 <Plans /> 後放回 <Roi />。 */
export function Roi() {
  return (
    <section id="roi">
      <div className="act wrap">
        <Rv>
          <span className="act-eyebrow">值不值得</span>
        </Rv>
        <Rv as="h2" delay={1}>
          把它當保險算，
          <br />
          不要當軟體算。
        </Rv>
      </div>
      <div className="wrap">
        <Rv className="roi">
          <div className="roi-card bad">
            <b>一次重大職災的代價</b>
            <ul>
              <li>
                <i>罰鍰</i>
                <span>職安法罰鍰單件 3–30 萬，可按次連罰</span>
              </li>
              <li>
                <i>停工</i>
                <span>勒令停工期間，管銷照燒、機具照租</span>
              </li>
              <li>
                <i>賠償</i>
                <span>民事和解與職災補償，常見數百萬</span>
              </li>
              <li>
                <i>工期</i>
                <span>延誤違約金，加上招標信譽的隱形損失</span>
              </li>
            </ul>
            <div className="roi-sum">動輒數百萬起——還不含刑責。</div>
          </div>
          <div className="roi-vs" aria-hidden="true">
            vs
          </div>
          <div className="roi-card good">
            <b>平台一年的費用</b>
            <ul>
              <li>
                <i>計價</i>
                <span>按工地、按月訂閱，含設備安裝與平台使用</span>
              </li>
              <li>
                <i>量級</i>
                <span>單一工地通常落在每月數萬元的量級</span>
              </li>
              <li>
                <i>彈性</i>
                <span>免綁多年約，工期結束即止</span>
              </li>
              <li>
                <i>移轉</i>
                <span>撤場設備可帶到下一個案場繼續用</span>
              </li>
            </ul>
            <div className="roi-sum ok">是一次事故成本的零頭。</div>
          </div>
        </Rv>
        <Rv as="p" className="roi-note" delay={1}>
          精確報價依工地規模與模組組合，勘場後給你——預約示範時，現場就能先估。
        </Rv>
      </div>
    </section>
  );
}
