import {showPage} from './tool-page.js';
import { t, lang } from "./language.js";
import * as masters from "./frequency.js";

import * as club from './lichess-frequency.js';

function moveAt(moves,depth){
  return Math.ceil(depth/2)+(depth%2?'.':'...')+moves[depth-1];
}

// Each frontier entry represents a distinct, observed sequence of moves.
// Follow its most frequent continuation and put the siblings back into
// contention with the other branches. Never add a parent count to a child.
function rankBranches(scores,lines,start){
  const root={children:new Map()};
  const remaining=new Set(scores.map((_,i)=>i));
  for(const [id,score] of scores.entries()){
    let node=root;
    for(const [offset,count] of score.counts.entries()){
      const depth=start+offset;
      const key=offset?lines[id].moves[depth-1]:lines[id].moves.slice(0,start).join(' ');
      const san=key.replace(/[+#]/g,'');
      if(!node.children.has(san))node.children.set(san,{depth,count,children:new Map(),ids:[]});
      node=node.children.get(san);
      node.ids.push(id);
    }
  }
  // A common opening stem cannot distinguish the variations.
  let stem=root;
  while(stem.children.size===1){
    const child=stem.children.values().next().value;
    if(child.ids.length!==scores.length||!child.children.size)break;
    stem=child;
  }
  const frontier=[...stem.children.values()];
  const ranked=[];
  function take(nodes){
    let best=0;
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i],b=nodes[best];
      if(a.count>b.count||a.count===b.count&&a.ids[0]<b.ids[0])best=i;
    }
    return nodes.splice(best,1)[0];
  }
  while(frontier.length){
    const branch=take(frontier);
    let node=branch;
    while(node.children.size){
      const children=[...node.children.values()];
      node=take(children);
      frontier.push(...children);
    }
    const id=node.ids.find(i=>scores[i].exact)??node.ids[0];
    scores[id].branch={depth:branch.depth,count:branch.count};
    ranked.push(id);
    remaining.delete(id);
  }
  // No evidence beyond a prefix already represented, or no evidence at all.
  const rest=[...remaining].sort((a,b)=>(scores[b].count||0)-(scores[a].count||0)||
    scores[b].depth-scores[a].depth||a-b);
  return ranked.concat(rest);
}

export function makePlan(course, progress) {
  const source=progress.source==='twic'?masters:club;
  const start=source===masters?8:4;
  const {frequency,games}=source;
  const all = course.lines.map((_, i) => i);
  // Missing prefixes (including everything beyond the source limit) are unknown.
  const scores=course.lines.map(({moves})=>{
    const counts=[];
    if(!moves.startFen)for(let n=start;n<=moves.length;n++){
      const path=moves.slice(0,n).join(' ').replace(/[+#]/g,'');
      if(!Object.hasOwn(frequency,path)||!frequency[path])break;
      counts.push(frequency[path]);
    }
    const depth=counts.length?counts.length+start-1:0;
    const exact=depth===moves.length && depth>0;
    const count=counts.at(-1);
    const label=exact?t('Весь вариант','Full line')+' · '+count.toLocaleString(lang):
      depth?t('До ','Through ')+moveAt(moves,depth)+' · '+count.toLocaleString(lang):
      t('Нет данных','No data');
    return {counts,count,exact,depth,label};
  });
  const available=scores.some(score=>score.depth);
  const popular = available && !!progress.popular;
  // A saved full course should also include newly appended lines.
  const previousFull=course.originalSize && progress.planVersion!==2 &&
    (progress.limit===course.originalSize || (!progress.limit && progress.depth===2));
  const count = previousFull?all.length:Math.min(
    all.length,
    progress.limit ||
      (course.tiers[progress.depth]?.count || all.length),
  );
  const ranked=rankBranches(scores,course.lines,start);
  const order = popular
    ? ranked
    : progress.limit
      ? course.order.slice(0, count).sort((a, b) => a - b)
      : course.order;
  let ids=order.slice(0,count);
  if(popular && course.tiers.some(tier=>tier.count===count)){
    const traps=order.filter(i=>course.lines[i].trap);
    const keep=new Set([...traps,...order.filter(i=>!course.lines[i].trap).slice(0,count-traps.length)]);
    ids=order.filter(i=>keep.has(i));
  }
  return {
    source:source===masters?'twic':'lichess',games,start,
    ids,
    count,
    popular,
    available,
    scores,
    ranked,
  };
}

export function planLabel(plan) {
  return (
    (plan.popular ? t("Топ", "Top") : t("Вариантов", "Lines")) +
    " · " +
    plan.count
  );
}

export function configure(course, plan, apply, first = false) {
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog plan-editor";
  const total = course.lines.length;
  dialog.innerHTML = `<form>
    <h2>План тренировки</h2>
    <label>Сколько вариантов <input type="number" required min="1" max="${total}" value="${plan.count}"> ${t("из", "of")} ${total}</label>
    <input aria-label="Количество вариантов" type="range" min="1" max="${total}" value="${plan.count}">
    <div class="presets"></div>
    <label>Порядок <select><option>По курсу</option><option ${plan.available ? "" : "disabled"}>По популярности</option></select></label>
    <label id="sample">${t('База','Database')} <select><option value="lichess">Lichess · 2026-11</option><option value="twic">TWIC 1600–1609</option></select></label>
    <p></p><div class="rankings"></div>
    <div class="presets"><button type="button" id="cancel-plan">Отмена</button><button id="depth-go">Применить</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const [number, slider] = form.querySelectorAll("input");
  const sort = form.querySelector("select");
  sort.selectedIndex = Number(plan.popular);
  const sample=form.querySelector('#sample select');
  sample.value=plan.source;
  sample.onchange=()=>{
    plan=makePlan(course,{source:sample.value,popular:true});
    render();
  };
  sort.options[1].disabled=!plan.available&&!makePlan(course,{source:plan.source==='twic'?'lichess':'twic'}).available;
  const presets = form.querySelector(".presets");
  for (const n of new Set(
    [5, 10, 20, ...course.tiers.map((t) => t.count), total]
      .filter((n) => n <= total)
      .sort((a, b) => a - b),
  )) {
    const button = document.createElement("button");
    button.type = "button";
    const tier=course.tiers.find(x=>x.count===n);
    button.textContent = tier ? tier.name+' · '+n : n;
    button.onclick = () => {
      number.value = slider.value = n;
      render();
    };
    presets.append(button);
  }
  const list = form.querySelector(".rankings");
  function render() {
    sample.parentElement.hidden=!sort.selectedIndex;
    list.replaceChildren();
    form.querySelector("p").textContent=sort.selectedIndex
      ? t('Сначала частые ветви. После общего начала сравниваем новые продолжения. Числа до указанного хода не складываются.','Common branches first. After a shared start, only new continuations compete. Counts through each move overlap. Don’t add them.')+
        ' '+plan.games.toLocaleString(lang)+t(' партий.',' games.')+(plan.source==='twic'?t(' До 24 полуходов.',' Up to 24 plies.'):'')
      :plan.available?'':t('Нет статистики для этого курса.','No data for this course.');
    if(!sort.selectedIndex)return;
    let group;
    const preview=makePlan(course,{popular:true,limit:+slider.value,source:sample.value,planVersion:2});
    for(const [rank,id] of preview.ids.entries()){
      const {counts,exact,depth,label,branch}=preview.scores[id];
      const moves=course.lines[id].moves;
      const section=branch?t('Частота ветвей','Branch frequency'):depth?t('Общее начало уже учтено','Shared start already covered'):t('Без статистики','Unranked');
      if(section!==group){
        const h=document.createElement('h3');
        h.textContent=group=section;
        list.append(h);
      }
      const row=document.createElement('details');
      const summary=document.createElement('summary');
      const title=document.createElement('span');
      title.textContent=(rank+1)+'. №'+(id+1)+' ▾';
      const score=document.createElement('b');
      score.textContent=branch?
        (exact&&branch.depth===depth?t('Весь вариант','Full line'):t('До ','Through ')+moveAt(moves,branch.depth))+' · '+branch.count.toLocaleString(lang):
        depth&&!exact?t('До ','Through ')+moveAt(moves,depth):label;
      summary.append(title,score);
      const path=document.createElement('p');
      course.lines[id].moves.forEach((san,i)=>{
        const move=document.createElement(i<depth?'strong':'span');
        move.textContent=(i%2?'':(i/2+1)+'. ')+san+' ';
        if(i>=plan.start-1&&i<depth)move.title=String(counts[i-plan.start+1]);
        path.append(move);
      });
      const evidence=document.createElement('p');
      evidence.textContent=label;
      if(depth&&!exact)evidence.textContent+=t(' · только начало, частота полного варианта неизвестна',' · prefix only, full line frequency unknown');
      // Show how many games reached the learner's reply within this branch.
      const side=course.lines[id].color||course.color;
      if(branch&&branch.depth<depth&&branch.depth%2===(side==='white'?0:1)){
        const next=branch.depth+1;
        const reply=document.createElement('small');
        reply.textContent=t('До ','Through ')+moveAt(moves,next)+' · '+counts[next-preview.start].toLocaleString(lang);
        score.append(reply);
      }
      row.append(summary,evidence,path);
      list.append(row);
    }
  }
  slider.oninput = () => {
    number.value = slider.value;
    render();
  };
  number.oninput = () => {
    slider.value = number.value;
    render();
  };
  sort.onchange = render;
  render();
  if(first&&!localStorage.getItem('tempo.active')){
    const login=document.createElement('button');
    login.type='button';
    login.textContent=t('Войти','Sign in');
    login.onclick=()=>document.querySelector('#cloud').click();
    dialog.querySelector('#cancel-plan').before(login);
  }
  dialog.querySelector("#cancel-plan").hidden = first;
  dialog.querySelector("#cancel-plan").onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (first) e.preventDefault();
  };
  dialog.onclose = () => dialog.remove();
  form.onsubmit = (e) => {
    e.preventDefault();
    dialog.close();
    apply(Number(number.value), !!sort.selectedIndex,sample.value);
  };
  showPage(dialog,'plan',null,first);
}

export function shortcuts(actions) {
  const help = document.createElement("dialog");
  help.className = "plan-dialog";
  help.innerHTML = "<h2>Горячие клавиши</h2>";
  for (const [key, [label]] of Object.entries(actions)) {
    const row = document.createElement("label");
    row.textContent = label;
    const keycap = document.createElement("kbd");
    keycap.textContent = key
      .replace("Key", "")
      .replace("ArrowUp", "↑")
      .replace("ArrowDown", "↓")
      .replace("ArrowLeft", "←")
      .replace("ArrowRight", "→")
      .replace("Space", "Пробел");
    row.append(keycap);
    help.append(row);
  }
  const close = document.createElement("button");
  close.textContent = "Закрыть · Esc";
  close.onclick = () => help.close();
  help.append(close);
  document.body.append(help);
  document.querySelector("#keys").onclick = () => showPage(help,'keys');
  document.addEventListener("keydown", (e) => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.repeat ||
      document.querySelector("dialog[open],#modal-root > *") ||
      e.target.closest("input,textarea,select,[contenteditable]")
    )
      return;
    if (e.code !== "Escape" && document.querySelector("#popover-root > *"))
      return;
    const action = actions[e.code];
    if (!action) return;
    e.preventDefault();
    action[1]();
  });
}
