import {showPage} from './tool-page.js';
import { t, lang } from "./language.js";

export function bindProgress(deck, plan, practice) {
  const tree = document.querySelector("#tree");
  tree.hidden = deck.course.section === "personal";
  tree.href = "visual.html?course=" + encodeURIComponent(deck.course.id);
  tree.textContent = t("Карта","Map");
  document.querySelector("#progress").onclick = () => {
    const {stats, course} = deck;
    const dialog = document.createElement("dialog");
    dialog.className = "plan-dialog";
    const pending = deck.pending(plan.ids);
    const keys = new Set(plan.ids.flatMap(i => deck.keys[i]).filter(key=>deck.paths.has(key)));
    const cards = [...keys].map(key=>stats.cards[key]).filter(Boolean);
    const next = cards.filter(c=>c.due>Date.now()).sort((a,b)=>a.due-b.due)[0];
    const accuracy = stats.total ? Math.round(100*stats.correct/stats.total)+'%' : '—';
    dialog.innerHTML = `<div class="presets"><h2>${t("Мой план","My plan")}</h2><button style="flex:none">${t("Закрыть","Close")}</button></div>
      <p>${t("Позиций изучено","Positions studied")} · ${cards.length} / ${keys.size}</p>
      <p>${t("Следующее повторение","Next review")} · ${next ? new Date(next.due).toLocaleString(lang) : "—"}</p>
      <p>${t("Весь курс","Entire course")} · ${t("точность","accuracy")} ${accuracy} · ${deck.streak()} ${t("дн.","days")} · ${Object.values(stats.days).reduce((a,b)=>a+b,0)*10} XP</p>
      <h3>${t("Повторить сейчас","Due now")} · ${pending.length}</h3>`;
    dialog.querySelector("button").onclick=()=>dialog.close();
    let offset=0;
    const more=document.createElement("button");
    more.textContent=t("Показать ещё","Show more");
    dialog.append(more);
    function page(){
      for(const [key,{index,ply}] of pending.slice(offset,offset+6)){
        const button=document.createElement("button");
        button.className="due-position";
        const prefix=course.lines[index].moves.slice(Math.max(0,ply-3),ply).join(" ");
        button.textContent=(stats.errors[key]?t("Ошибка","Mistake"):t("Повтор","Review"))+" · №"+(index+1)+" · "+(prefix||t("Начало","Start"))+" →";
        button.onclick=()=>{dialog.close();practice(index,ply)};
        more.before(button);
      }
      offset+=6;
      more.hidden=offset>=pending.length;
    }
    more.onclick=page;
    page();
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    showPage(dialog,'progress');
  };
}
