import {collect} from './trends.js';
import {showPage} from './tool-page.js';
import { t } from "./language.js";
import {parseGames,gameList} from './game-review.js';

import {profile} from './profile.js';

// Track public game identities per side. No PGN, access tokens or passwords are stored.
const linkKey = site=>'public-games:'+site;
export const linked = site=>JSON.parse(profile.getItem(linkKey(site)) || 'null');
async function markFresh(site,user,color,games,signal){
  const previous=linked(site);
  const link=previous?.user.toLowerCase()===user.toLowerCase()?previous:{user};
  const seen=new Set(link[color]?.ids);
  for(const game of games){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(game.gameId));
    const id=Array.from(new Uint8Array(bytes).slice(0,12),v=>v.toString(16).padStart(2,'0')).join('');
    game.fresh=!seen.has(id);
    seen.add(id);
  }
  signal.throwIfAborted();
  const prior=link[color]?.sample||[];
  const fresh=sample(games,prior);
  const identity=g=>g.source||[g.date,g.time,g.opponent,g.notation||g.start].join('/');
  const ids=new Set(fresh.map(identity));
  link[color]={sampleTime:Date.now(),sample:fresh.concat(prior.filter(g=>!ids.has(identity(g)))), ids:[...seen].slice(-500),time:Date.now()};
  profile.setItem(linkKey(site),JSON.stringify(link));
}

// A provider's cooldown must not block local PGN imports or the other provider.
const pauseKey=site=>'tempo.games.retry.'+site;
export function playerName(input){
  return input.trim().replace(/^https?:\/\/(?:www\.)?(?:lichess\.org\/@\/|chess\.com\/member\/)/i,'').split(/[/?#]/)[0].replace(/^@/,'');
}

async function request(site,url,signal,params){
  if(Number(sessionStorage.getItem(pauseKey(site)))>Date.now())throw Error('cooldown');
  const query=new URLSearchParams({site,...params});
  let response;
  if(location.hostname==='k1ritan1.github.io'){
    const config=await (await fetch(new URL('../public-config.json',import.meta.url),{signal})).json();
    if(new URL(config.url).origin!=='https://lmocxlwzisnvnwjsgqfv.supabase.co')throw Error('config');
    response=await fetch(new URL('/functions/v1/public-games',config.url),{
      method:'POST',headers:{apikey:config.publishable},body:query,signal,credentials:'omit'
    });
  }else response=await fetch('/api/public-games?'+query,{signal,cache:'no-store'});
  // A static host has no companion endpoint. Allow direct public requests there.
  if(!response.headers.has('X-Tempo-API')&&(response.status===404||response.headers.get('content-type')?.includes('text/html'))){
    response=await fetch(url,{signal,credentials:'omit'});
  }
  if(response.status===429){
    const header=response.headers.get('Retry-After');
    const until=Number(header)>0?Date.now()+Number(header)*1000:Date.parse(header);
    sessionStorage.setItem(pauseKey(site),String(Math.max(Date.now()+60000,until||0)));
    throw Error('cooldown');
  }
  if(!response.ok)throw Error('unavailable');
  return response;
}
export function retryMessage(site){
  const seconds=Math.ceil((Number(sessionStorage.getItem(pauseKey(site)))-Date.now())/1000);
  return seconds>0?t('Лимит запросов. Повторите через ','Rate limited. Retry in ')+seconds+t(' с. ','s. '):'';
}

async function ratings(site,user){
  const id=encodeURIComponent(user.toLowerCase());
  const lichess=site==='lichess';
  const url=lichess?'https://lichess.org/api/user/'+id:'https://api.chess.com/pub/player/'+id+'/stats';
  const response=await request(site,url,AbortSignal.timeout(23000),{user,kind:'ratings'});
  const data=await response.json();
  const scores={};
  for(const mode of ['rapid','blitz','bullet']){
    const value=lichess?data.perfs?.[mode]:data['chess_'+mode]?.last;
    if(Number.isFinite(value?.rating)&&value.games!==0)scores[mode]=value.rating;
  }
  return scores;
}

export async function refreshRatings(site,user,signal){
  const scores=await ratings(site,user);
  signal.throwIfAborted();
  const link=linked(site);
  if(!Object.keys(scores).length||link?.user!==user)return;
  const history=link.history||[];
  if(JSON.stringify(history.at(-1)?.scores)!==JSON.stringify(scores))history.push({time:Date.now(),scores});
  profile.setItem(linkKey(site),JSON.stringify({...link,scores,history:history.slice(-30)}));
}

export async function fetchGames(site, user, color, archives) {
  const name = encodeURIComponent(user.toLowerCase());
  const get=(url,kind='games',month='')=>request(site,url,AbortSignal.timeout(23000),{kind,user,color,month});
  if (site === "lichess") {
    const response = await get(
      "https://lichess.org/api/games/user/" +
        name +
        "?max=50&color=" +
        color +
        "&clocks=false&evals=false&opening=false",
    );
    const text=await response.text();
    if(text.trim()&&!text.trimStart().startsWith('['))throw Error('unexpected format');
    return text;
  }
  const load=async()=> (await (await get("https://api.chess.com/pub/player/"+name+"/games/archives","archives")).json()).archives;
  const months=archives?(archives.months??=await load()):await load();
  const url=months.at(-1);
  if (!url) return "";
  if(new URL(url).origin!=='https://api.chess.com')throw Error();
  const archive = await (await get(url,'games',new URL(url).pathname.split('/').slice(-2).join('/'))).json();
  return archive.games
    .filter(
      (g) =>
        g.rules === "chess" &&
        g[color].username.toLowerCase() === user.toLowerCase(),
    )
    .slice(-50).reverse()
    .map((g) => g.pgn)
    .join("\n\n");
}

// Public game metadata and moves only, without PGN comments or private headers.
function sample(games,previous=[]){
  // Games sharing an opening can have entirely different endings.
  const prior=new Map(previous.map(g=>[(g.notation||g.start).join(' '),g]));
  return games.map(({start,eco,outcome,notation,opponent,date,phases,source,time,mode,rating})=>{
    const old=prior.get(notation.join(' '));
    return {start,eco,outcome,notation,opponent,date,phases,source,time,mode,rating,checks:old?.checks,scores:old?.scores,marks:old?.marks};
  });
}
export function saveChecks(site,account){
  const current=linked(site);
  if(!current||current.user!==account.user)return;
  for(const color of ['white','black']){
    if(account[color]?.sampleTime&&current[color]?.sampleTime===account[color].sampleTime)
      current[color].sample=account[color].sample;
  }
  current.trend=collect(current);
  profile.setItem(linkKey(site),JSON.stringify(current));
}

// Keep provider requests sequential. The requested count is per colour.
export async function importGames(site,user,color,archives,limit,signal,progress){
 const name=encodeURIComponent(user.toLowerCase());
 const matches=new Map();
 let until='',months;
 if(site==='chess'){
  const url='https://api.chess.com/pub/player/'+name+'/games/archives';
  archives.months??=(await (await request(site,url,AbortSignal.timeout(23000),{kind:'archives',user,color})).json()).archives;
  months=[...archives.months];
 }
 while(matches.size<limit){
  signal?.throwIfAborted();
  const params={kind:'games',user,color};
  let text;
  if(months){
   const url=months.pop();
   if(!url)break;
   const path=new URL(url);
   if(path.origin!=='https://api.chess.com')throw Error('archive');
   params.month=path.pathname.split('/').slice(-2).join('/');
   const page=await (await request(site,url,AbortSignal.timeout(23000),params)).json();
   text=page.games.filter(g=>g.rules==='chess'&&g[color]?.username?.toLowerCase()===user.toLowerCase()).reverse().map(g=>g.pgn).join('\n\n');
  }else{
   if(until)params.until=until;
   const url='https://lichess.org/api/games/user/'+name+'?max=50&color='+color+'&clocks=false&evals=false&opening=false'+(until?'&until='+until:'');
   text=await (await request(site,url,AbortSignal.timeout(23000),params)).text();
   if(!text.trim())break;
  }
  for(const g of parseGames(text,color,user).games){
   if(g.outcome==='unknown')continue;
   matches.set(g.gameId,g);
   if(matches.size>=limit)break;
  }
  progress?.(color,matches.size);
  if(!months){
   const records=text.split(/\n(?=\[Event )/).filter(s=>s.trim());
   if(records.length<50||matches.size>=limit)break;
   const last=records.at(-1);
   const date=last.match(/\[UTCDate "([\d.]+)"/)?.[1]?.replaceAll('.','-');
   const time=last.match(/\[UTCTime "([\d:]+)"/)?.[1];
   const next=Date.parse(date+'T'+time+'Z')-1;
   if(!Number.isFinite(next)||until&&next>=Number(until))throw Error('pagination');
   until=String(next);
  }
  if(matches.size<limit)await new Promise(done=>setTimeout(done,450));
 }
 return [...matches.values()];
}

export function importLimit(parent){
 const label=document.createElement('label');
 label.textContent=t('Партий за каждый цвет','Games per color');
 const input=document.createElement('input');
 input.type='number';input.min='1';input.step='1';input.value='50';input.required=true;
 label.append(input);parent.append(label);
 return input;
}

export async function syncSample(site,user,archive,signal,limit,progress){
  if(limit!==undefined&&(!Number.isSafeInteger(limit)||limit<1))throw Error('limit');
  const sides={},archives={};
  for(const color of ['white','black']){
    if(!archive&&limit){
      sides[color]=await importGames(site,user,color,archives,limit,signal,progress);
      continue;
    }
    const text=archive??await fetchGames(site,user,color,archives);
    signal?.throwIfAborted();
    const {games}=parseGames(text,color,user);
    const unique=[...new Map(games.map(g=>[g.gameId,g])).values()];
    sides[color]=unique.filter(g=>g.outcome!=='unknown').slice(0,limit);
  }
  if(!sides.white.length&&!sides.black.length)throw Error('empty');
  const previous=linked(site);
  const link=previous?.user.toLowerCase()===user.toLowerCase()?previous:{user};
  if(signal&&link.user!==previous?.user)throw Error('changed');
  const prior={trend:link.trend};
  if(!archive)link.lastSync=Date.now();
  for(const color of ['white','black']){
    if(archive&&!sides[color].length)continue;
    const old=link[color]?.sample||[];
    const fresh=sample(sides[color],old);
    // The old format had neither a public URL nor a clock. Match each
    // legacy record only once so identical games on one day stay distinct.
    const legacyKey=g=>[g.date,g.opponent,(g.notation||g.start).join(' ')].join('/');
    const counts=new Map();
    for(const game of fresh){
      const id=legacyKey(game);
      counts.set(id,(counts.get(id)||0)+1);
    }
    prior[color]={sample:[]};
    {
      const key=g=>g.source||[g.date,g.time,g.opponent,(g.notation||g.start).join(' ')].join('/');
      const ids=new Set(fresh.map(key));
      for(const game of old){
        const id=legacyKey(game);
        if(!game.source&&!game.time&&counts.get(id)){
          counts.set(id,counts.get(id)-1);
          continue;
        }
        prior[color].sample.push(game);
        if(!ids.has(key(game)))fresh.push(game);
      }
    }
    link[color]={...link[color],sample:fresh,sampleTime:Date.now()};
  }
  link.trend=collect(prior);
  profile.setItem(linkKey(site),JSON.stringify(link));
  return sides.white.length+sides.black.length;
}

export function leaks(course, deck, practice) {
  const stop=new AbortController();
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog leaks";
  dialog.innerHTML = `<div class="presets"><h2>Мои партии</h2><button id="exit">Закрыть</button></div>
  <p>${t("Первое отклонение от курса за " + (course.color === "white" ? "белых" : "чёрных") + ".", "First deviation as " + course.color + ".")}</p>
  <select><option value="file">Файл PGN</option><option value="lichess">Lichess</option><option value="chess">Chess.com</option></select>
  <input id="local-file" type="file" accept=".pgn,.txt">
  <input type="text" aria-label="${t('Имя игрока','Player name')}">
  <section id="public-link" hidden>
    <label><input type="checkbox"> ${t('Запомнить профиль, соперников и ходы на этом устройстве','Remember profile, opponents and moves on this device')}</label>
    <p>${t('Только публичные партии. Обновление вручную.','Public games only. Refresh manually.')}</p>
    <button id="ratings">${t('Обновить рейтинги','Refresh ratings')}</button>
    <p id="ratings-list" role="status"></p>
    <details id="rating-history" hidden><summary>${t('История рейтинга','Rating history')}</summary><ol></ol></details>
    <small></small> <button id="unlink">${t('Отвязать','Unlink')}</button>
    <details><summary>${t('Загрузить PGN этого игрока','Import PGN for this player')}</summary>
      <input id="profile-pgn" type="file" accept=".pgn,.txt">
    </details>
  </section>
  <button id="run">Найти отклонения</button><p id="report" role="status"></p><div id="results"></div>`;
  document.body.append(dialog);
  showPage(dialog,'games');
  const find = (s) => dialog.querySelector(s);
  const site = find("select"),
    file = find("[type=file]"),
    name = find("[type=text]");
  const amount=importLimit(dialog);
  find('#run').before(amount.parentElement);
  find("#exit").onclick = () => dialog.close();
  dialog.onclose = () => {stop.abort();dialog.remove()};
  const remember=find('[type=checkbox]');
  const archive=find('#profile-pgn');
  const lock=state=>{
    for(const el of [site,name,file,archive,remember,find('#ratings'),find('#unlink'),find('#run')])el.disabled=state;
  };
  const formatScores=(scores,old={})=>{
    const labels={rapid:t('Рапид','Rapid'),blitz:t('Блиц','Blitz'),bullet:t('Пуля','Bullet')};
    return Object.entries(scores).map(([mode,value])=>{
      const diff=value-old[mode];
      return labels[mode]+' '+value+(diff?' ('+(diff>0?'+':'')+diff+')':'');
    }).join(' · ');
  };
  const display=(scores,old)=>{find('#ratings-list').textContent=formatScores(scores,old)};
  const refresh=()=>{
    const saved=linked(site.value);
    const time=saved?.[course.color]?.time;
    const history=saved?.history||[];
    find('#rating-history').hidden=!history.length;
    find('#rating-history ol').replaceChildren(...history.map((entry,i)=>{
      const li=document.createElement('li');
      li.textContent=new Date(entry.time).toLocaleString()+' · '+formatScores(entry.scores,history[i-1]?.scores);
      return li;
    }).reverse());
    find('#public-link').hidden=!file.hidden;
    find('#unlink').hidden=!saved;
    find('#public-link small').textContent=saved?[saved.user,time&&new Date(time).toLocaleString()].filter(Boolean).join(' · '):'';
    find('#run').textContent=file.hidden && remember.checked?
      t('Обновить партии','Sync games'):t('Анализировать партии','Analyze games');
  };
  find('#ratings').onclick=async()=>{
    const user=playerName(name.value);
    const output=find('#ratings-list');
    if(!user){name.focus();return}
    lock(true);
    output.textContent=t('Проверяем рейтинг…','Checking ratings…');
    try{
      const scores=await ratings(site.value,user);
      if(stop.signal.aborted)return;
      if(!Object.keys(scores).length){
        output.textContent=t('Нет рейтингов за сыгранные партии','No rated games found');
        return;
      }
      const saved=linked(site.value);
      const link=saved?.user.toLowerCase()===user.toLowerCase()?saved:{user};
      display(scores,link.scores);
      if(remember.checked){
        const history=link.history||[];
        if(JSON.stringify(history.at(-1)?.scores)!==JSON.stringify(scores))history.push({time:Date.now(),scores});
        profile.setItem(linkKey(site.value),JSON.stringify({...link,scores,history:history.slice(-30)}));
        refresh();
      }
    }catch{
      const saved=linked(site.value);
      const same=saved?.user.toLowerCase()===user.toLowerCase()&&saved.scores;
      output.textContent=retryMessage(site.value)+(same?
        t('Нет обновления. Сохранено: ','Refresh failed. Saved ratings: ')+formatScores(saved.scores):
        t('Рейтинги недоступны. Проверьте имя или повторите позже.','Ratings unavailable. Check the name or try later.'));
    }
    finally{lock(false)}
  };
  name.oninput=()=>{display({});find('#results').replaceChildren();find('#report').textContent=''};
  remember.onchange=refresh;
  archive.onchange=()=>{if(archive.files.length)find('#run').click()};
  find('#unlink').onclick=()=>{
    profile.removeItem(linkKey(site.value));
    profile.removeItem('tempo.auto-review.'+site.value);
    site.onchange();
  };
  site.onchange = () => {
    find('#results').replaceChildren();
    find('#report').textContent='';
    const saved=linked(site.value);
    name.value=saved?.user||'';
    display(saved?.scores||{});
    archive.closest('details').open=false;
    archive.value='';
    remember.checked=!!saved;

    file.hidden = site.value !== "file";
    name.placeholder=file.hidden?t('Ник или ссылка на профиль','Username or profile URL'):t('Ваш ник в PGN (необязательно)','Your PGN name (optional)');
    refresh();
  };
  site.value=['lichess','chess'].find(id=>linked(id))||'file';
  site.onchange();
  find("#run").onclick = async () => {
    if(!amount.reportValidity())return;
    const report = find("#report");
    const results = find("#results");
    const user = file.hidden?playerName(name.value):name.value.trim();
    if (file.hidden ? !user : !file.files.length) {
      archive.value='';
      report.textContent = t("Выберите файл или укажите имя игрока.","Choose a file or enter a username.");
      return;
    }

    lock(true);
    report.textContent = t("Проверяем партии…","Checking games…");
    try {
      const imported=archive.files[0];
      archive.value='';
      const text = imported?await imported.text():file.hidden
        ? null
        : await file.files[0].text();
      const hits = new Map();
      const parsed=text===null?{games:await importGames(site.value,user,course.color,{},amount.valueAsNumber,stop.signal),skipped:0}:parseGames(text,course.color,user);
      parsed.games=parsed.games.slice(0,amount.valueAsNumber);
      const skipped=parsed.skipped;
      const games=file.hidden?[...new Map(parsed.games.map(g=>[g.gameId,g])).values()]:parsed.games;
      const syncing=file.hidden && remember.checked && games.length;
      if(syncing){
        await markFresh(site.value,user,course.color,games,stop.signal);
        refresh();
        games.sort((a,b)=>Number(b.fresh)-Number(a.fresh));
      }
      if(stop.signal.aborted)return;
      if(!games.length&&results.children.length){
        report.textContent=t('Нет новых данных. Показан прежний разбор.','No matching data. Showing previous analysis.');
        return;
      }
      results.replaceChildren();
      const checked=games.length;
      for (const game of games) {
        for (const m of game.moves) {
          if(Number(m.before.split(' ')[5])<2)continue;
          const position = m.before.split(" ").slice(0, 4).join(" ");
          const choices = deck.alternatives.get(position);
          if (!choices || choices.has(m.san)) continue;
          const expected = [...choices][0];
          const key = position + " " + expected;
          const path = deck.paths.get(key)[0];
          const id = key + " " + m.san;
          const hit = hits.get(id) || {
            path,
            played: m.san,
            expected,
            count: 0, losses:0,
          };
          hit.count++;
          if(game.outcome==='loss')hit.losses++;
          hits.set(id, hit);
          break;
        }
      }
      const total=key=>games.filter(g=>g.outcome===key).length;
      report.textContent=checked?
        t('Партий','Games')+' · '+checked+' · '+t('Победы / ничьи / поражения','Wins / draws / losses')+' '+[total('win'),total('draw'),total('loss')].join(' / ')+
        (total('unknown')?' · '+t('Без результата','Unfinished')+' '+total('unknown'):'')+
        ' · '+t('Разных отклонений','Distinct deviations')+' '+hits.size:t('Нет подходящих партий.','No matching games.');
      if(syncing)report.textContent+=' · '+t('Новых','New')+' '+games.filter(g=>g.fresh).length;
      if(skipped)report.textContent+=' · '+t('Пропущено','Skipped')+' '+skipped;
      const outcomes=['win','draw','loss'];
      if(outcomes.some(key=>total(key))){
        const bar=document.createElement('div');
        bar.className='result-split';
        bar.setAttribute('role','img');
        bar.ariaLabel=report.textContent;
        const labels=[t('Победы','Wins'),t('Ничьи','Draws'),t('Поражения','Losses')];
        outcomes.forEach((key,i)=>{
          const segment=document.createElement('i');
          segment.style.flex=String(total(key));
          segment.title=labels[i]+' · '+total(key);
          segment.hidden=!total(key);
          bar.append(segment);
        });
        results.append(bar);
      }
      if(hits.size){
        const note=document.createElement('p');
        note.textContent=t('Слева ваш ход, справа ход курса. Отклонение может быть хорошим ходом.','Your move is on the left, the course move on the right. A deviation can still be good.');
        results.append(note);
      }
      for (const hit of [...hits.values()].sort((a, b) => b.count - a.count)) {
        const button = document.createElement("button");
        button.textContent =
          "№" +
          (hit.path.index + 1) +
          " · " +
          hit.played +
          " → " +
          hit.expected +
          "  ×" +
          hit.count + t(" · поражений "," · losses ")+hit.losses +
          t(" · Повторить", " · Review");
        button.onclick = () => {
          dialog.close();
          practice(hit.path);
        };
        results.append(button);
      }
      if(checked){
        const provider=site.value;
        const account=syncing?linked(provider):null;
        gameList(results,games,course.color,stop.signal,(game,scores,checks,marks)=>{
          if(!account)return;
          const sample=account[course.color].sample.find(g=>g.notation?.join(' ')===game.notation.join(' '));
          if(!sample)return;
          Object.assign(sample,{scores,checks,marks});
          saveChecks(provider,account);
        });
      }
    } catch {
      if(file.hidden)archive.closest('details').open=true;
      report.textContent=retryMessage(site.value)+t('Не удалось загрузить партии. Проверьте имя или выберите PGN.','Could not load games. Check the username or import PGN.')+
        (results.children.length?t(' Показан прежний разбор.',' Showing previous analysis.'):'');
    } finally {
      lock(false);
    }
  };
}
