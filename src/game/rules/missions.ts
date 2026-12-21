// 任務模式：每張檯面一串任務，依序完成；全部完成後進入「終極任務」。
// 任務目標用通用的事件種類描述，之後的新檯面只要換一份清單。

export type GoalKind =
  | 'lanes' // 頂端通道全亮
  | 'ramp' // 坡道打中
  | 'bank' // 三標全倒
  | 'combo' // 打出 N 連擊（達到即算）
  | 'multiball' // 開始多球
  | 'jackpot' // 多球大獎
  | 'orbit' // 環形軌道
  | 'spinner' // 旋轉片轉動
  | 'bumper' // 凸塊
  | 'saucer' // 鎖球洞
  | 'magnet'; // 被磁鐵吸住

export interface MissionDef {
  name: string;
  desc: string;
  kind: GoalKind;
  count: number;
}

export interface MissionSet {
  missions: MissionDef[];
  wizard: { name: string; desc: string; seconds: number };
}

export const MISSIONS: Record<string, MissionSet> = {
  'neon-city': {
    missions: [
      { name: '點亮街燈', desc: '讓頂端 N-E-O-N 四條通道全部亮起', kind: 'lanes', count: 1 },
      { name: '高架快線', desc: '打中坡道 3 次', kind: 'ramp', count: 3 },
      { name: '拆除行動', desc: '打倒右側三標 2 次', kind: 'bank', count: 2 },
      { name: '街頭連擊', desc: '坡道或環形軌道打出 3 連擊', kind: 'combo', count: 3 },
      { name: '午夜狂歡', desc: '鎖 3 顆球，開始三球齊發', kind: 'multiball', count: 1 }
    ],
    wizard: { name: '霓虹巔峰', desc: '45 秒內所有得分 ×3，坡道與環形軌道每次 +50,000', seconds: 45 }
  },
  'space-station': {
    missions: [
      { name: '星圖點亮', desc: '讓頂端 S-T-A-R 四條通道全部亮起', kind: 'lanes', count: 1 },
      { name: '推進器點火', desc: '讓左側旋轉片轉 25 圈', kind: 'spinner', count: 25 },
      { name: '小行星帶', desc: '撞擊行星凸塊 20 次', kind: 'bumper', count: 20 },
      { name: '衛星擊落', desc: '打倒中央上方三標 2 次', kind: 'bank', count: 2 },
      { name: '太空站啟動', desc: '鎖 3 顆球進右上對接艙，開始三球齊發', kind: 'multiball', count: 1 }
    ],
    wizard: { name: '超光速跳躍', desc: '45 秒內所有得分 ×3，兩條軌道坡道每次 +50,000', seconds: 45 }
  },
  'deep-sea': {
    missions: [
      { name: '潛入深海', desc: '讓頂端 D-E-E-P 四條通道全部亮起', kind: 'lanes', count: 1 },
      { name: '珊瑚礁', desc: '撞擊珊瑚凸塊 20 次', kind: 'bumper', count: 20 },
      { name: '漩渦', desc: '打上漩渦坡道 3 次', kind: 'ramp', count: 3 },
      { name: '尋寶', desc: '把球打進右側沉船凹槽 3 次', kind: 'saucer', count: 3 },
      { name: '海怪甦醒', desc: '鎖 3 顆球進沉船凹槽，開始三球齊發', kind: 'multiball', count: 1 }
    ],
    wizard: { name: '亞特蘭提斯之心', desc: '45 秒內所有得分 ×3，磁鐵一直開著，坡道每次 +50,000', seconds: 45 }
  },
  'lava-temple': {
    missions: [
      { name: '點燃聖火', desc: '讓頂端 F-I-R-E 四條通道全亮 2 次', kind: 'lanes', count: 2 },
      { name: '石像崩落', desc: '打倒任一組三標共 3 次', kind: 'bank', count: 3 },
      { name: '火山口', desc: '球掉進左側火山口 3 次', kind: 'saucer', count: 3 },
      { name: '熔岩連擊', desc: '坡道或環形軌道打出 4 連擊', kind: 'combo', count: 4 },
      { name: '神殿覺醒', desc: '多球時拿到 3 次大獎', kind: 'jackpot', count: 3 }
    ],
    wizard: { name: '火山爆發', desc: '45 秒內所有得分 ×3，坡道與環形軌道每次 +50,000', seconds: 45 }
  }
};
