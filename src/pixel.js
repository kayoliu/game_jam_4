// 像素圖：用文字陣列畫，每個字元是一個像素，'.' 是透明。
// 美術要換圖時，可以直接改這裡，或把 tex() 換成載入 png。
import { Texture } from 'pixi.js';

export const PAL = {
  w: '#eef0f6', W: '#f6efd8', y: '#f2c14e', Y: '#fff3a0', o: '#e06a2a', b: '#6b4226',
  r: '#d6403a', g: '#5fb04a', k: '#1a1420', s: '#aab4c4', c: '#a8e6ff', n: '#3d6fd6',
  q: '#7ee08a', d: '#110a14', D: '#2a1a30', B: '#7ac8ff', P: '#d8c8d0', R: '#9a3036',
};

/** 12×12 圖示：轉輪符號、卡片、商店 */
export const ICON = {
  code: ['ssssssssssss', 'skkkkkkkkkks', 'skqkkkkkkkks', 'skkqkqqqkkks', 'skqkkkkkkkks', 'skkkkqqkkkks', 'skkkkkkkkkks', 'ssssssssssss', '....ssss....', '...ssssss...', '............', '............'],
  doc: ['.WWWWWWW....', '.WkkkkkWW...', '.WWWWWWWWW..', '.WkkkkkkkW..', '.WWWWWWWWW..', '.WkkkkkkkW..', '.WWWWWWWWW..', '.WkkkkkWWW..', '.WWWWWWWWW..', '.WWWWWWrrW..', '.WWWWWWrrW..', '............'],
  call: ['............', '..rrr.......', '.rrrr.......', '.rrr........', '.rr.........', '.rr.........', '.rrr....rr..', '..rrr..rrrr.', '...rrrrrrrr.', '....rrrrrr..', '............', '............'],
  mail: ['............', '............', 'WWWWWWWWWWWW', 'WkWWWWWWWWkW', 'WWkWWWWWWkWW', 'WWWkWWWWkWWW', 'WWWWkkkkWWWW', 'WWWWWWWWWWWW', 'WWWWWWWWWWWW', '............', '............', '............'],
  coffee: ['...W..W.....', '....W..W....', '...W..W.....', '.ssssssss...', '.sbbbbbbsss.', '.sbbbbbbs.s.', '.sbbbbbbs.s.', '.sbbbbbbsss.', '.sbbbbbbs...', '..ssssss....', '.ssssssssss.', '............'],
  slack: ['.......YYYY.', '.........Y..', '........Y...', '.......YYYY.', '..YYY.......', '....Y.......', '...Y........', '..YYY.......', '............', 'cccccccccc..', 'cWWWWWWWWc..', 'cccccccccc..'],
  blame: ['............', '.......r....', '.......rr...', '.......rrr..', '.rrrrrrrrrr.', '.rrrrrrrrrrr', '.rrrrrrrrrr.', '.......rrr..', '.......rr...', '.......r....', '............', '............'],
  ot: ['....yyyy....', '..yyyy......', '.yyyy.......', '.yyy.....Y..', 'yyy.....YYY.', 'yyy......Y..', 'yyy.........', '.yyy........', '.yyyy....yy.', '..yyyyyyyy..', '....yyyy....', '............'],
  intern: ['...yyyyyy...', '..yyyyyyyy..', '.yyyyyyyyyy.', '.yykyyyykyy.', '.yyyyyyyyyy.', '.ykyyyyyyky.', '.yykkkkkkyy.', '..yyyyyyyy..', '...yyyyyy...', '............', '............', '............'],
  eye: ['............', '............', '...WWWWWW...', '.WW......WW.', 'W...rrrr...W', 'W..rrkkrr..W', 'W..rrkkrr..W', 'W...rrrr...W', '.WW......WW.', '...WWWWWW...', '............', '............'],
  heart: ['............', '.rr...rr....', 'rrrr.rrrr...', 'rrrrrrrrr...', 'rrrrrrrrr...', '.rrrrrrr....', '..rrrrr.....', '...rrr......', '....r.......', '............'],
  coin: ['....yyyy....', '..yyYYYYyy..', '.yyYyyyyYyy.', '.yYyyyyyyYy.', '.yYyyyyyyYy.', '.yYyyyyyyYy.', '.yyYyyyyYyy.', '..yyYYYYyy..', '....yyyy....', '............'],
  phones: ['...ssssss...', '..s......s..', '.s........s.', '.s........s.', 'kkk......kkk', 'kkk......kkk', 'kkk......kkk', '.k........k.', '............', '............', '............', '............'],
  gym: ['............', '............', '.ss......ss.', 'sss......sss', 'sssWWWWWWsss', 'sss......sss', '.ss......ss.', '............', '............', '............', '............', '............'],
  palm: ['..gggg.gggg.', '.gg..ggg..gg', '.....gbg....', '......b.....', '......b.....', '.....b......', '.....b......', '....b.......', 'yyyyyyyyyyyy', '.yyyyyyyyyy.', '............', '............'],
};

/** 角色剪影 */
const BOSS = ['......dddddddd......', '.....dddddddddd.....', '....dddddddddddd....', '....ddrrddddrrdd....', '....dddddddddddd....', '....dddddddddddyyy..', '.....dddddddddd.....', '...dddddPPPPddddd...', '..dddddddPoddddddd..', '.ddddddddoodddddddd.', '.ddddddddoodddddddd.', 'ddd.dddddooddddd.ddd', 'ddd.ddddddoddddd.ddd', 'ddd.dddddddddddd.ddd', 'dd..dddddddddddd..dd', '....dddddddddddd....', '....DDDDDDDDDDDD....', '.....ddddd.dddd.....', '.....dddd...ddd.....', '.....dddd...ddd.....', '....ddddd...dddd....', '...dddddd...ddddd...'];
export const SPRITE = {
  player: ['.....dddddd.....', '....dddddddd....', '...dddddddddd...', '...ddBBddBBdd...', '...dddddddddd...', '....dddddddd....', '.....dddddd.....', '....ddPPPPdd....', '...dddPrrPddd...', '..ddddddrdddddd.', '..dddddrrrddddd.', '.ddd.dddrddd.ddd', '.dd..ddddddd..dd', '.BBBBBBBBBB...dd', '.BBBBBBBBBB.....', '.DDDDDDDDDD.....', '....ddd.ddd.....', '....ddd.ddd.....', '....dd...dd.....', '...ddd...ddd....'],
  boss: BOSS,
  big: ['....yyyyyyyyyyyy....', '.....yyyyyyyyyy.....', ...BOSS],
  // 工作小怪：程式 = 小蟲、報告 = 紙堆怪、客戶 = 電話怪
  code: ['...q......q.....', '....q....q......', '.....dddd.......', '...dddddddd.....', '..ddqddddqdd....', '..dddddddddd....', 'd.dddDDDDddd.d..', '.ddddDddDdddd...', 'd.dddDDDDddd.d..', '..dddddddddd....', '.d..d....d..d...', 'd..d......d..d..'],
  doc: ['....PPPPPPP.....', '...PPPPPPPPP....', '..PPddPPPddPP...', '..PPPPPPPPPPP...', '..PPPdddddPPP...', '..PPPPPPPPPPP...', '.PPPPPPPPPPPP...', '.PDDDDDDDDDDP...', '.PPPPPPPPPPPPP..', '..PDDDDDDDDP....', '..PPPPPPPPPPP...', '...dd....dd.....'],
  call: ['.RRRRRRRRRRRR...', 'RRRRRRRRRRRRRR..', 'RRR........RRR..', '....RRRRRR......', '...RRRRRRRR.....', '..RRWRRRRWRR....', '..RRRRRRRRRR....', '..RRRdddRRRR....', '..RRdWdWdRRR....', '..RRRdddRRRR....', '..RRRRRRRRRR....', '...dd....dd.....'],
};

const cache = new Map();

/** 把文字像素陣列轉成 Pixi Texture（最近鄰縮放，保持像素感） */
export function tex(key, rows, pal = PAL) {
  if (cache.has(key)) return cache.get(key);
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  const t = Texture.from(c);
  t.source.scaleMode = 'nearest';
  cache.set(key, t);
  return t;
}

export const iconTex = (k) => tex('icon:' + k, ICON[k]);
export const spriteTex = (k) => tex('sprite:' + k, SPRITE[k]);
