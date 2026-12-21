import type { ReactNode } from 'react';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="mb-1.5 text-[14px] font-extrabold tracking-[1px] text-[#ffd166]">{title}</h3>
      <div className="space-y-1 text-[13px] leading-relaxed text-slate-200">{children}</div>
    </section>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <span className="w-[86px] shrink-0 font-bold text-[#9be7ff]">{k}</span>
      <span>{children}</span>
    </div>
  );
}

export default function GuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-40 flex items-center justify-center bg-[#05040e]/85 p-3" onClick={onClose}>
      <div
        className="modal-scanlines max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-2xl border-[3px] border-[#00f5d4] px-5 py-5 text-left shadow-[0_0_36px_rgba(0,245,212,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-arcade-display text-[24px] font-bold tracking-[2px] text-[#00f5d4]">玩法說明</h2>
          <button type="button" onClick={onClose} className="cursor-pointer rounded-md border border-white/25 px-3 py-1 text-sm font-bold text-slate-200 hover:border-[#00f5d4]">
            關閉
          </button>
        </div>

        <Section title="操作">
          <Row k="左擋板">A 或 ← 鍵；手機或平板按畫面左半邊任何地方</Row>
          <Row k="右擋板">D 或 → 鍵；手機或平板按畫面右半邊任何地方</Row>
          <Row k="發射">按住 S、↓ 或空白鍵蓄力，放開就發射；手機按住下方的發射鈕。按越久越用力</Row>
          <Row k="暫停">P 或 Esc，或按右上角暫停鈕</Row>
          <Row k="收起按鈕列">H 鍵</Row>
        </Section>

        <Section title="檯面上的機關">
          <Row k="坡道">把球打進坡道入口，球會沿著立體軌道繞一圈再回到擋板前。連續上坡道會累積連擊。</Row>
          <Row k="三標">三個會倒下的標靶，全部打倒得到大分，並點亮鎖球、重開出口回彈。</Row>
          <Row k="鎖球洞">鎖球亮時把球打進洞裡就鎖住一顆；鎖滿 3 顆開始多球。</Row>
          <Row k="上方滾道">球滾過上方的字母燈會點亮；全部點亮，獎勵倍數加一（最多 5×）。按擋板可以左右移動亮燈。</Row>
          <Row k="彈跳柱">碰到會把球彈開並加分。</Row>
          <Row k="轉盤">球穿過會轉，轉越多圈分數越多。</Row>
          <Row k="繞場軌道">從側邊打上去繞過頂端，算連擊。</Row>
          <Row k="磁鐵">滾道燈全亮後待命，會抓住球再往上丟（部分檯面才有）。</Row>
          <Row k="出口回彈">亮著時，球從左側出口掉下去會被彈回來一次。</Row>
          <Row k="救球">剛發球的幾秒內掉球不算，會再給你一顆。</Row>
        </Section>

        <Section title="多球與大獎">
          <p>多球時每上一次坡道或繞場軌道都是大獎，大獎會越來越大。拿到 3 次大獎後，鎖球洞亮起「超級大獎」，值 4 倍大獎。</p>
        </Section>

        <Section title="任務模式">
          <p>每張檯面有 5 個任務，要依序完成，右上角會顯示目前任務和進度。5 個都完成就進入 45 秒的終極任務：所有得分變 3 倍。終極任務結束後進入第 2 輪，任務目標會變多。</p>
        </Section>

        <Section title="經典模式">
          <p>沒有任務，3 顆球單純拚分數。任務模式和經典模式的最高分分開記。</p>
        </Section>

        <Section title="八張檯面">
          <p>每張檯面的佈置、機關和音樂都不一樣。極光冰原比較滑，蒸汽工廠左右兩邊都有出口回彈。有些檯面在左上或右上多一支小擋板，按同一邊的鍵會一起動。</p>
        </Section>

        <Section title="手機與畫質">
          <p>直放、橫放都能玩，兩手可以同時按左右兩邊。設定裡可以選畫質：自動會先用合適的畫質，太卡就自動降低；也可以自己選高、中、低。選單上的「加到主畫面」可以把遊戲放到手機桌面，打開就是全螢幕。</p>
        </Section>

        <Section title="存檔">
          <p>最高分、成就、音樂設定和上次選的檯面都存在這個瀏覽器裡。換瀏覽器或清除網站資料就會不見。</p>
        </Section>
      </div>
    </div>
  );
}
