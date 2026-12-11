'use client';

/**
 * 「區域安全」：同一張工地平面圖，輪播三種情境——區域定位、禁止進入、轉角人車示警。
 * 位置全部由情境時間 t（秒）算出，沒有隨機值；點分頁可停在該情境反覆播放。
 * prefers-reduced-motion 時停在各情境最關鍵的一刻（KEY_T）。
 */
import { useEffect, useRef, useState } from 'react';
import { Rv } from './reveal';

type P = [number, number];
type Key = [t: number, x: number, y: number];

const SCENES = [
  {
    key: 'locate',
    tab: '區域定位',
    desc: '誰在哪一區、每區幾個人，平面圖上直接看。',
    dur: 9,
    keyT: 6.4,
    view: [0, 0, 1000, 560],
    steps: [
      { at: 0.4, t: '人員位置即時上圖', s: '三個區域，同一張平面圖' },
      { at: 2.0, t: '離開 A 區，走上施工便道', s: 'A 區人數 4 → 3' },
      { at: 5.0, t: '抵達材料區', s: '材料區人數 2 → 3，自動更新' },
    ],
  },
  {
    key: 'keepout',
    tab: '禁止進入',
    desc: '畫好禁區，靠近先提醒，踏進去立刻告警。',
    dur: 10,
    keyT: 4.6,
    view: [92, 22, 893, 500],
    steps: [
      { at: 2.05, t: '靠近警戒線', s: '現場語音先提醒' },
      { at: 2.69, t: '踏入開挖・塔吊區', s: '現場廣播：請立即離開' },
      { at: 4.0, t: '已通知工安主管', s: '附現場畫面與時間' },
      { at: 6.95, t: '人員離開，解除', s: '全程自動留下紀錄' },
    ],
  },
  {
    key: 'corner',
    tab: '人車碰撞・轉角示警',
    desc: '便道轉角互相看不到，系統先幫雙方看到。',
    dur: 10.5,
    keyT: 3.7,
    view: [170, 96, 540, 302],
    steps: [
      { at: 0.4, t: '便道轉角，兩側有人和車', s: 'A 區擋住視線，彼此看不到' },
      { at: 2.2, t: '距離過近，轉角示警', s: '警示燈亮起，提醒雙方' },
      { at: 4.0, t: '車停、人停', s: '保持安全距離' },
      { at: 6.2, t: '人員先過，車再走', s: '警示解除' },
    ],
  },
] as const;

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (p: number) => p * p * (3 - 2 * p);

/** 依關鍵點內插位置，回傳 [x, y, 朝向角度] */
function along(keys: Key[], t: number): [number, number, number] {
  let deg = 0;
  for (let i = 1; i < keys.length; i++) {
    const [t0, x0, y0] = keys[i - 1];
    const [t1, x1, y1] = keys[i];
    if (x0 !== x1 || y0 !== y1) deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    if (t <= t1) {
      const p = clamp((t - t0) / (t1 - t0));
      return [x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, deg];
    }
  }
  const last = keys[keys.length - 1];
  return [last[1], last[2], deg];
}

/* 情境 1：一人從 A 區走到材料區，其他人在原區小幅走動 */
const MOVER: Key[] = [[0, 330, 180], [2, 400, 322], [3.4, 330, 372], [5, 285, 452], [6, 262, 478], [9, 262, 478]];
const STAFF: { p: P; a: number }[] = [
  { p: [150, 130], a: 20 }, { p: [250, 215], a: 200 }, { p: [390, 138], a: 90 },
  { p: [705, 150], a: 150 }, { p: [786, 300], a: 300 }, { p: [738, 400], a: 45 }, { p: [828, 384], a: 160 }, { p: [878, 440], a: 260 },
  { p: [178, 490], a: 0 }, { p: [350, 490], a: 180 },
];
/* 情境 2：走近 → 踏入開挖・塔吊區 → 退回 */
const INTRUDER: Key[] = [[0, 500, 372], [2.2, 618, 345], [4, 735, 300], [5.5, 735, 300], [7.5, 618, 345], [9, 520, 372], [10, 520, 372]];
/* 情境 3：砂石車由上往下、人員由左往右，在 A 區轉角交會 */
const TRUCK: Key[] = [[0, 515, 92], [3.6, 515, 205], [4, 515, 210], [8.2, 515, 210], [10.5, 515, 300]];
const WALKER: Key[] = [[0, 225, 350], [3.6, 392, 350], [4, 402, 350], [5.6, 402, 350], [8.6, 600, 352], [10.5, 606, 352]];

function Person({ at, tone = 'ok', ping, k = 1 }: { k?: number; at: [number, number, number]; tone?: 'ok' | 'warn' | 'bad' | 'me'; ping?: boolean }) {
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) scale(${k})`} className={`sz-p ${tone}`}>
      {ping && <circle r="22" className="sz-ping" />}
      <circle r="17" className="sz-halo" />
      <g transform={`rotate(${at[2].toFixed(0)})`}>
        <rect x="-5.5" y="-11" width="11" height="22" rx="5.5" className="sz-vest" />
        <circle r="6.2" className="sz-hat" />
        <path d="M2.5-4.6a5.2 5.2 0 0 1 0 9.2" className="sz-brim" />
      </g>
    </g>
  );
}

function Truck({ at, hot }: { at: [number, number, number]; hot: boolean }) {
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${at[2].toFixed(0)})`} className={`sz-truck${hot ? ' hot' : ''}`}>
      <path d="M50-15L128-42V42L50 15Z" className="sz-beam" />
      <rect x="-54" y="-20" width="72" height="40" rx="4" className="bed" />
      <path d="M-40-20v40M-22-20v40M-4-20v40" className="rib" />
      <rect x="21" y="-18" width="29" height="36" rx="6" className="cab" />
      <rect x="36" y="-14" width="8" height="28" rx="3" className="glass" />
    </g>
  );
}

/* 便道上的鋪路鋼板（x, y, 寬, 高, 微轉角度）與三角錐；都在工區內，沒有車道線或斑馬線 */
const PLATES = [
  [474, 318, 40, 88, -1], [517, 320, 40, 88, 1.2], [478, 226, 36, 84, 0.8], [518, 224, 36, 84, -1],
  [388, 324, 80, 38, 1], [390, 366, 78, 38, -1.2], [564, 324, 80, 38, -0.8], [566, 366, 78, 38, 1],
];
const CONES: P[] = [[464, 92], [464, 168], [566, 92], [566, 168], [586, 300], [606, 428], [200, 420], [320, 420]];

/** 平面圖底圖：三個情境共用。夯實土面＋施工便道（輪胎痕、鋼板、三角錐） */
function Plan() {
  return (
    <g>
      <rect x="20" y="20" width="960" height="520" rx="16" className="sz-site" />
      <path d="M472 21Q478 120 470 210T458 316Q330 326 210 318T21 324V408Q160 416 300 409T560 414Q604 410 646 400V328Q604 324 574 314Q556 230 562 140T556 21Z" className="sz-haul" />
      <g className="sz-rut">
        <path d="M499 24Q504 130 498 220T500 330" />
        <path d="M531 24Q536 130 530 220T532 330" />
        <path d="M24 350Q200 344 380 351T644 349" />
        <path d="M24 384Q200 378 380 385T644 383" />
      </g>
      {PLATES.map(([x, y, w, h, r]) => (
        <g key={`${x}-${y}`} transform={`rotate(${r} ${x + w / 2} ${y + h / 2})`} className="sz-plate">
          <rect x={x} y={y} width={w} height={h} rx="1.5" />
          <circle cx={x + 6} cy={y + 6} r="1.8" />
          <circle cx={x + w - 6} cy={y + h - 6} r="1.8" />
        </g>
      ))}
      <path d="M676 334L914 326L920 474L682 478Z" className="sz-pit" />
      <path d="M694 350L898 343L903 458L699 462Z" className="sz-pit in" />
      <g transform="translate(838 204)" className="sz-crane">
        <circle r="94" className="reach" />
        <g transform="rotate(148)">
          <path d="M-34-5H94V5H-34Z" className="jib" />
          <path d="M0-5L12 5L24-5L36 5L48-5L60 5L72-5L84 5" className="web" />
          <rect x="-40" y="-9" width="16" height="18" className="load" />
          <circle cx="76" r="4.5" className="hook" />
        </g>
        <rect x="-11" y="-11" width="22" height="22" className="mast" />
        <path d="M-11-11L11 11M11-11L-11 11" className="web" />
      </g>
      {CONES.map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`} className="sz-cone">
          <rect x="-5.5" y="-5.5" width="11" height="11" rx="2" />
          <circle r="3.6" />
          <circle r="1.5" className="tip" />
        </g>
      ))}
    </g>
  );
}

const ZONES = [
  { n: 'A 區', x: 60, y: 60, w: 390, h: 240, c: 'teal' },
  { n: '開挖・塔吊區', x: 650, y: 60, w: 290, h: 430, c: 'amber' },
  { n: '材料區', x: 60, y: 430, w: 390, h: 92, c: 'blue' },
];

function Locate({ t }: { t: number }) {
  const me = along(MOVER, t);
  const counts = [t < 2 ? 4 : 3, 5, t < 5 ? 2 : 3];
  return (
    <>
      {ZONES.map((z, i) => (
        <g key={z.n} className={`sz-zone ${z.c}${(i === 0 && t >= 2 && t < 3) || (i === 2 && t >= 5 && t < 6.2) ? ' hit' : ''}`}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="12" />
          <text x={z.x + 16} y={z.y + 31} className="sz-name">
            {z.n}
          </text>
          <text x={z.x + z.w - 16} y={z.y + 33} textAnchor="end" className="sz-count">
            {counts[i]} 人
          </text>
        </g>
      ))}
      {STAFF.map((s, i) => (
        <Person key={i} k={1.25} at={[s.p[0] + Math.sin(t * 0.7 + i * 1.9) * 9, s.p[1] + Math.cos(t * 0.55 + i * 2.3) * 5, s.a + Math.sin(t * 0.5 + i) * 30]} />
      ))}
      <polyline points={MOVER.filter((k) => k[0] <= t).map((k) => `${k[1]},${k[2]}`).concat(`${me[0]},${me[1]}`).join(' ')} className="sz-trail" />
      <Person at={me} k={1.25} tone="me" ping />
    </>
  );
}

function KeepOut({ t }: { t: number }) {
  const inside = t >= 2.69 && t < 6.95;
  const near = !inside && t >= 2.05 && t < 7.62;
  return (
    <>
      <rect x="60" y="60" width="390" height="240" rx="12" className="sz-bldg" />
      <rect x="610" y="30" width="358" height="488" rx="20" className={`sz-buffer${near ? ' on' : ''}`} />
      <g className={`sz-keep${inside ? ' on' : ''}`}>
        <rect x="650" y="60" width="290" height="430" rx="10" />
        <text x="795" y="92" textAnchor="middle" className="sz-name">
          開挖・塔吊區・禁止進入
        </text>
      </g>
      <g transform="translate(586 262)" className={`sz-horn${inside ? ' on' : near ? ' near' : ''}`}>
        {(inside || near) && (
          <>
            <path d="M12-13a18 18 0 0 1 0 26" />
            <path d="M20-21a30 30 0 0 1 0 42" />
          </>
        )}
        <circle r="13" />
        <path d="M-6-3h4l5-4.5v15L-2 3h-4z" className="ic" />
      </g>
      <Person at={along(INTRUDER, t)} tone={inside ? 'bad' : near ? 'warn' : 'ok'} ping={inside || near} />
    </>
  );
}

function Corner({ t }: { t: number }) {
  const truck = along(TRUCK, t);
  const man = along(WALKER, t);
  const front = truck[1] + 50;
  const hot = t >= 2.2 && t < 6.2;
  const dist = Math.hypot(man[0] - truck[0], man[1] - front) * 0.05;
  const mid: P = [(man[0] + truck[0]) / 2, (man[1] + front) / 2];
  return (
    <>
      <g className="sz-bldg-g">
        <rect x="60" y="60" width="390" height="240" rx="12" className="sz-bldg" />
        <text x="300" y="196" textAnchor="middle" className="sz-name">
          A 區（視線死角）
        </text>
      </g>
      <g transform="translate(450 300)" className={`sz-beacon${hot ? ' on' : ''}`}>
        {hot && (
          <>
            <circle r="46" className="glow" />
            <circle r="26" className="glow" />
          </>
        )}
        <circle r="10" className="lamp" />
      </g>
      {t < 8.2 && <line x1={man[0]} y1={man[1]} x2={truck[0]} y2={front} className={`sz-dist${hot ? ' on' : ''}`} />}
      <Truck at={[truck[0], truck[1], 90]} hot={hot} />
      <Person at={[man[0], man[1], 0]} tone={hot ? 'bad' : 'ok'} ping={hot} />
      {t < 6.2 && (
        <g transform={`translate(${(mid[0] + (hot ? 100 : 130)).toFixed(1)} ${(mid[1] + 14).toFixed(1)})`} className={`sz-m${hot ? ' on' : ''}`}>
          <rect x="-40" y="-17" width="80" height="34" rx="9" />
          <text y="7" textAnchor="middle">
            {dist.toFixed(1)} m
          </text>
        </g>
      )}
    </>
  );
}

function status(scene: number, t: number): { tone: 'ok' | 'warn' | 'bad'; text: string } {
  if (scene === 0) return { tone: 'ok', text: t < 2 || t >= 5 ? '場內 11 人・全部在區域內' : '場內 11 人・1 人在便道' };
  if (scene === 1) {
    if (t >= 2.69 && t < 6.95) return { tone: 'bad', text: '有人闖入開挖・塔吊區' };
    if (t >= 2.05 && t < 7.62) return { tone: 'warn', text: '接近禁區，請留意' };
    return { tone: 'ok', text: '禁區內無人' };
  }
  if (t >= 2.2 && t < 6.2) return { tone: 'bad', text: '轉角有人車接近' };
  return { tone: 'ok', text: t < 2.2 ? '轉角監看中' : '已安全通過' };
}

export function SafeZone() {
  const ref = useRef<HTMLDivElement>(null);
  const [{ scene, t }, setPos] = useState<{ scene: number; t: number }>({ scene: 0, t: SCENES[0].keyT });
  const [box, setBox] = useState<readonly number[]>(SCENES[0].view);
  // 使用者點過分頁就不再自動換情境，只重播該情境
  const st = useRef({ scene: 0, t: 0, held: false, reduced: false, box: [...SCENES[0].view] as number[] });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = st.current;
    s.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (s.reduced) return;
    let raf = 0;
    let prev = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // 約 30fps 就夠順，省電
      if (prev && now - prev < 30) return;
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0;
      prev = now;
      s.t += dt;
      if (s.t >= SCENES[s.scene].dur) {
        s.t = 0;
        if (!s.held) s.scene = (s.scene + 1) % SCENES.length;
      }
      const to = SCENES[s.scene].view;
      if (s.box.some((v, i) => Math.abs(v - to[i]) > 0.3)) {
        s.box = s.box.map((v, i) => v + (to[i] - v) * Math.min(1, dt * 5));
        setBox(s.box);
      }
      setPos({ scene: s.scene, t: s.t });
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      prev = 0;
      if (e.isIntersecting) raf = requestAnimationFrame(frame);
    }, { threshold: 0.15 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  function pick(i: number) {
    const s = st.current;
    s.scene = i;
    s.held = true;
    s.t = s.reduced ? SCENES[i].keyT : 0;
    if (s.reduced) {
      s.box = [...SCENES[i].view];
      setBox(s.box);
    }
    setPos({ scene: i, t: s.t });
  }

  const sc = SCENES[scene];
  const now = status(scene, t);
  // 切換情境時淡入，避免硬切
  const fade = ease(clamp(t / 0.45));
  return (
    <section className="mod wrap sz" id="m-zone">
      <div className="sz-head">
        <Rv as="h3">
          區域安全。
          <br />
          踏進危險之前，就先示警。
        </Rv>
        <Rv as="p" delay={1}>
          人在哪一區、哪裡不能進、轉角有沒有車，現場和工安同時知道。
        </Rv>
      </div>
      <Rv as="figure" className="mod-frame is-live">
        <div ref={ref} className="sz-body">
          <div className={`sz-stage ${now.tone}`}>
            <div className="sz-status">
              <i />
              {now.text}
            </div>
            <svg viewBox={box.map((v) => v.toFixed(1)).join(' ')} className={`sz-${sc.key}`} role="img" aria-label={`${sc.tab}示意動畫：${sc.desc}`}>
              <Plan />
              <g opacity={fade.toFixed(2)}>
                {scene === 0 && <Locate t={t} />}
                {scene === 1 && <KeepOut t={t} />}
                {scene === 2 && <Corner t={t} />}
              </g>
            </svg>
          </div>
          <ol className="sz-log" aria-hidden="true">
            {sc.steps.map((x) => (
              <li key={x.t} className={t >= x.at ? 'on' : ''}>
                <b>{x.t}</b>
                <span>{x.s}</span>
              </li>
            ))}
          </ol>
        </div>
      </Rv>
      <Rv className="sz-tabs" delay={1}>
        {SCENES.map((x, i) => (
          <button key={x.key} type="button" aria-pressed={i === scene} className={i === scene ? 'on' : ''} onClick={() => pick(i)}>
            <b>{x.tab}</b>
            <span>{x.desc}</span>
            <i style={{ transform: `scaleX(${i === scene ? (t / x.dur).toFixed(3) : 0})` }} />
          </button>
        ))}
      </Rv>
      <p className="sz-note">動畫為情境示意，實際區域與示警方式依現場規劃。</p>
    </section>
  );
}
