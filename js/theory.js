import {t} from './language.js';
import {Chess} from '../vendor/chess.js';

const plans={
 italian:['Сравните давление на f7 и удар в центре. Перед атакой проверьте, успеют ли чёрные провести …d5.','Compare pressure on f7 with central play. Check whether Black has time for …d5 before attacking.'],
 alapin:['Если пешка d4 изолирована, держите фигуры на доске и готовьте d5. При разменах проверьте, кто займёт открытую линию c.','With an isolated d4 pawn, keep pieces and prepare d5. After exchanges look for control of the c-file.'],
 'caro-kann':['Определите цель для подрыва …c5. При закрытом центре проверьте, можно ли вывести белопольного слона до …e6.','Find a target for …c5. In a closed centre, check whether the light-square bishop can leave before …e6.'],
 'caro-counter':['Сравните пространство на королевском фланге с уязвимостью d4. Прежде чем двигать пешки, посчитайте нападения на основание цепи.','Balance kingside space against the weakness of d4. Count attacks on the base of the chain before pushing pawns.'],
 french:['После …c5 следите за d4. Если центр закрыт, переведите фигуры к королю, но сначала рассчитайте …f6.','Watch d4 after …c5. In a closed centre transfer pieces towards the king after checking …f6.'],
 'french-black':['Против цепи d4–e5 давите на d4 по линии c. После размена в центре найдите активную диагональ белопольному слону.','Against d4–e5 pressure d4 down the c-file. After central exchanges find an active diagonal for the light-square bishop.'],
 london:['Проверьте контроль e5 и защиту b2. Если чёрные давят на d4, сравните укрепление центра с контрударом c4.','Check control of e5 and the defence of b2. Against pressure on d4 compare reinforcing the centre with c4.'],
 'queens-gambit':['Сравните размен на d5 с сохранением напряжения. В структуре Карлсбад выбирайте между b4–b5 и подготовкой e4.','Compare exchanging on d5 with keeping the tension. In a Carlsbad structure choose between b4–b5 and preparing e4.'],
 scotch:['При открытой линии d проверьте связки с ферзём. Сравните давление на c6 с продвижением e5.','On an open d-file look for pins against the queen. Compare pressure on c6 with e5.'],
 ponziani:['После вскрытия центра проверьте шахи по линии e. Если c3 освободилось, оцените развитие коня через это поле.','After the centre opens check for checks on the e-file. If c3 is free, consider developing a knight there.'],
 scandinavian:['Используйте темпы на ферзя для развития. До длинной рокировки проверьте давление по линиям c и d.','Use tempi against the queen to develop. Check pressure on the c- and d-files before castling long.'],
 kan:['Сравните давление по линии c с освобождающим …d5. Перед …b5 проверьте e5 и защиту пешки e6.','Compare c-file pressure with the freeing …d5. Check e5 and the defence of e6 before …b5.'],
 okelly:['Проверьте, мешает ли …a6 прыжку на b5. После …e5 заранее предусмотрите контроль слабого поля d5.','Check how …a6 limits jumps to b5. Plan control of the weak d5 square after …e5.'],
 'open-sicilian':['Прежде чем атаковать на фланге, рассчитайте ответ …d5. При разносторонних рокировках сравните темпы с атакой по линии c.','Calculate …d5 before starting a flank attack. With opposite castling compare tempi against counterplay on the c-file.']
};

export async function expandTheory(base){
 const patches=(await import('./theory/'+base.id+'.js')).default;
 const lines=base.lines.slice();
 for(const [i,p] of Object.entries(patches)){
   const old=lines[i];
   if(old?.moves.some((m,j)=>m!==p.moves[j]))throw Error('Stale course data '+base.id+' '+i);
   const line=lines[i]={...old,...p};
   if(old?.trap&&!line.trap)line.name=t('Тактический разбор','Tactical review');
   if(p.trap&&!line.name)line.name=t('Мат','Checkmate')+' · '+p.moves.at(-1);
   if(p.error!=null){
     const mistake=p.moves[p.error];
     line.name=t('Ловушка','Trap')+' · '+mistake+'? '+p.key;
   }
 }
 const traps=lines.filter(l=>l.trap).length;
 const sizes=[Math.max(15,traps+5),30,60,lines.length].filter(x=>x<=lines.length);
 const names=[t('Основы','Essentials'),t('Средний','Intermediate'),t('Продвинутый','Advanced')];
 const tiers=[...new Set(sizes)].map((count,i)=>({count,name:count===lines.length?t('Весь курс','Full Mastery'):names[i]}));
 return {...base,lines,tiers,originalSize:base.lines.length};
}

export function finishPlan(course,line){
 if(line.trap)return line.mate?t('Мат. У короля нет легального ответа.','Checkmate. The king has no legal escape.'):
   t('Материальный перевес в пешечных единицах','Material advantage in pawn units')+' +'+line.net+'.';
 if(!plans[course.id])return '';
 return t(...plans[course.id])+(line.forecast?' '+t('Пример','Example')+' · '+line.forecast:'');
}

export function tacticalNote(line,ply){
 if(line.error==null || ply!==line.error+1)return '';
 const b=new Chess();
 for(const san of line.moves.slice(0,ply))b.move(san);
 const move=b.move(line.key);
 const piece={p:t('пешку','pawn'),n:t('коня','knight'),b:t('слона','bishop'),r:t('ладью','rook'),q:t('ферзя','queen')}[move.captured];
 const idea=piece?t('Забираем '+piece+' на '+move.to+'. Проверьте ответные шахи перед следующим взятием.','Take the '+piece+' on '+move.to+'. Check counterchecks before capturing again.'):
   t('Сравните угрозы после ','Compare threats after ')+line.key+'.';
 const threats=b.moves({verbose:true});
 const targets=b.board().flat().filter(p=>p&&p.color===b.turn()&&p.type!=='p'&&b.attackers(p.square,move.color).includes(move.to));
 const motif=b.isCheckmate()?t('Мат. Нет ни отхода короля, ни взятия, ни перекрытия.','Mate. No king move, capture or block is legal.'):
   targets.length>1?t('Двойной удар по ','Double attack on ')+targets.map(p=>p.square).join(', ')+'.':
   b.isCheck()?t('Шах. Число легальных ответов — ','Check. Legal replies — ')+threats.length+'.':
   targets.length?t('Ход нападает на фигуру на ','This attacks the piece on ')+targets[0].square+'.':idea;
 return line.moves[line.error]+'? '+motif+' '+t('Вместо ошибки соперник мог сыграть','The opponent could instead play')+' '+line.defense+'.';
}
