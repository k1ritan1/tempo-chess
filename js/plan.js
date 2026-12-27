import { t, lang } from "./language.js";
import { frequency, games } from "./frequency.js";

export function makePlan(course, progress) {
  const all = course.lines.map((_, i) => i);
  // Missing prefixes (including everything beyond the source limit) are unknown.
  const scores=course.lines.map(({moves})=>{
    const counts=[];
    if(!moves.startFen)for(let n=8;n<=Math.min(24,moves.length);n++){
      const path=moves.slice(0,n).join(' ').replace(/[+#]/g,'');
      if(!Object.hasOwn(frequency,path)||!frequency[path])break;
      counts.push(frequency[path]);
    }
    const depth=counts.length?counts.length+7:0;
    const exact=depth===moves.length && depth>0;
    const count=counts.at(-1);
    const label=exact?count.toLocaleString(lang)+t(' партий',' games'):
      depth?t('До ','Through ')+Math.ceil(depth/2)+(depth%2?'.':'...')+moves[depth-1]+' · '+count:
      t('Нет данных','No data');
    return {counts,count,exact,depth,label};
  });
  const available=scores.some(score=>score.depth);
  const popular = available && !!progress.popular;
  const count = Math.min(
    all.length,
    progress.limit ||
      (course.tiers[progress.depth]?.count || all.length),
  );
  const ranked=all.slice().sort((a,b)=>{
    const x=scores[a],y=scores[b];
    return Number(y.exact)-Number(x.exact) ||
      (x.exact?y.count-x.count:y.depth-x.depth) ||
      (y.count||0)-(x.count||0) || a-b;
  });
  const order = popular
    ? ranked
    : progress.limit
      ? course.order.slice(0, count).sort((a, b) => a - b)
      : course.order;
  return {
    ids: order.slice(0, count),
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
    <p></p><div class="rankings"></div>
    <div class="presets"><button type="button" id="cancel-plan">Отмена</button><button id="depth-go">Применить</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const [number, slider] = form.querySelectorAll("input");
  const sort = form.querySelector("select");
  sort.selectedIndex = Number(plan.popular);
  const presets = form.querySelector(".presets");
  for (const n of new Set(
    [5, 10, 20, ...course.tiers.map((t) => t.count), total]
      .filter((n) => n <= total)
      .sort((a, b) => a - b),
  )) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = n === total ? "Все" : n;
    button.onclick = () => {
      number.value = slider.value = n;
      render();
    };
    presets.append(button);
  }
  const list = form.querySelector(".rankings");
  function render() {
    list.replaceChildren();
    form.querySelector("p").textContent=sort.selectedIndex
      ? t('Сначала полные совпадения по числу партий. Затем частичные по длине совпадения. Указан последний подтверждённый ход.','Full lines by game count first, then partial matches by depth. The last confirmed move is shown.')+
        ' TWIC 1600–1609 · '+games.toLocaleString(lang)+t(' партий. Охват 8–24 полухода.',' games. Coverage 8–24 plies.')
      :plan.available?'':t('Нет статистики для этого курса.','No data for this course.');
    if(!sort.selectedIndex)return;
    let group;
    for(const [rank,id] of plan.ranked.slice(0,+slider.value).entries()){
      const {counts,exact,depth,label}=plan.scores[id];
      const section=exact?t('Весь вариант','Full line'):depth?t('Только начало','Partial matches'):t('Без статистики','Unranked');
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
      score.textContent=label;
      summary.append(title,score);
      const path=document.createElement('p');
      course.lines[id].moves.forEach((san,i)=>{
        const move=document.createElement(i<depth?'strong':'span');
        move.textContent=(i%2?'':(i/2+1)+'. ')+san+' ';
        if(i>=7&&i<depth)move.title=String(counts[i-7]);
        path.append(move);
      });
      row.append(summary,path);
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
    apply(Number(number.value), !!sort.selectedIndex);
  };
  dialog.showModal();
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
  document.querySelector("#keys").onclick = () => help.showModal();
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
