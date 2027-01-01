import {showPage} from './tool-page.js';
import {profile,owner,switchPlayer} from './profile.js';
import {t} from './language.js';
import "./backup.js";
const button = document.querySelector("#cloud");
const local = ['localhost','127.0.0.1'].includes(location.hostname);
const config=await fetch(local?'supabase.local.json':'public-config.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
if (!config) {
  if(button){
    button.textContent=t('Нет связи с облаком','Cloud offline');
    button.onclick=()=>location.reload();
    const top=document.querySelector('#account-head');
    if(top)top.textContent=button.textContent;
  }
} else {
  connectCloud(config);
}
function connectCloud({url,publishable}) {
const client = window.supabase.createClient(url, publishable,{auth:{flowType:'pkce'}});
const callback=new URL('train.html',location.href).href;
const returning=sessionStorage.getItem('tempo.google')==='pending';
const authURL=new URL(location.href);
const cancelled=returning&&(authURL.searchParams.has('error')||new URLSearchParams(authURL.hash.slice(1)).has('error'));
const prefix = "sync:";
const allowed = (k) =>
  /^(tempo:(?!last$|my-)|openreps:(clock:|settings$|custom-courses$|tactics$|progress:(?!my-)))/.test(k);
let lastRead=0, account, active, timeout, syncStage='read';
const diagnosticKey='tempo.sync.diagnostics';
function diagnostics(){
  try{return JSON.parse(sessionStorage.getItem(diagnosticKey)||'[]')}catch{return []}
}
function recordSyncError(error){
  const status=[401,403,409,429,500,502,503,504].includes(error?.status)?String(error.status):null;
  const code=['42501','23505','PGRST116','PGRST301'].includes(error?.code)?error.code:null;
  const reason=status||code||(error instanceof TypeError?'network':'unknown');
  try{sessionStorage.setItem(diagnosticKey,JSON.stringify([{time:new Date().toISOString(),stage:syncStage,reason},...diagnostics()].slice(0,10)))}catch{}
}
function label(text) {
  if (button) button.textContent = text;
  const top=document.querySelector('#account-head');
  if(top)top.textContent=text;
}
async function digest(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  ).join(".");
}
async function reconcile(choose) {
  const player = account;
  if (!player) return;
  label(t('Обновление…','Syncing…'));
  syncStage='read';
  const table = () => client.from("tempo_progress");
  const { data, error } = await table()
    .select("item,revision")
    .eq("player", player);
  if (error) throw error;
  const remote = new Map(data.map((row) => [row.item, row]));
  const keys = new Set([
    ...remote.keys(),
    ...profile.keys().map((k) =>
      k.startsWith(prefix) ? k.slice(prefix.length) : k,
    ),
  ]);
  const incoming = [];
  // Fetch only changed rows, in bounded batches. Check revisions before applying.
  const changed = data.filter(row => allowed(row.item) &&
    JSON.parse(profile.getItem(prefix + row.item) || "null")?.revision !== row.revision);
  for(let i=0;i<changed.length;i+=25){
    const batch=changed.slice(i,i+25);
    const latest=await table().select("item,revision,payload").eq("player",player)
      .in("item",batch.map(row=>row.item));
    if(latest.error)throw latest.error;
    for(const row of batch){
      const match=latest.data.find(x=>x.item===row.item&&x.revision===row.revision);
      if(!match){queue();return}
      row.payload=match.payload;
    }
  }
  for (const item of keys) {
    if (!allowed(item)) continue;
    const row = remote.get(item);
    const old = JSON.parse(profile.getItem(prefix + item) || "null");
    const payload = profile.getItem(item);
    const hash = await digest(payload);
    let revision = row?.revision;
    if (row && old?.revision === revision && hash === old.hash) continue;
    if(player!==account)return;
    if(row && old?.revision!==revision && !("payload" in row)){queue();return}
    if (payload !== row?.payload) {
      const blank =
        item.startsWith("tempo:") &&
        payload &&
        !Object.keys(JSON.parse(payload).cards || {}).length &&
        !Object.keys(JSON.parse(payload).errors || {}).length &&
        !JSON.parse(payload).total;
      if (!old && !row && blank) continue;
      const localChange = old ? hash !== old.hash : payload !== null && !blank;
      const cloudChange = row && row.revision !== old?.revision;
      let download = cloudChange && !localChange;
      if (cloudChange && localChange) {
        if (!choose) {
          label(t('Выбрать версию','Resolve conflict'));
          return;
        }
        const choice = prompt(
          t("Две версии ","Two versions of ") +
            item +
            t(". Введите 1 для облака или 2 для этого устройства.",". Enter 1 for cloud or 2 for this device."),
        );
        if (!["1", "2"].includes(choice)) {
          label(t('Выбрать версию','Resolve conflict'));
          return;
        }
        download = choice === "1";
      }
      if (download) {
        incoming.push({ item, row, payload, hash: await digest(row.payload) });
        continue;
      }
      if (!row && payload === null) continue;
      revision = crypto.randomUUID();
      syncStage='upload';
      const request = row
        ? table()
            .update({ payload, revision })
            .eq("player", player)
            .eq("item", item)
            .eq("revision", row.revision)
        : table().insert({ player, item, payload, revision });
      const result = await request.select("revision").single();
      if(["PGRST116","23505"].includes(result.error?.code)){
        label(t('Версия изменилась, повторяем…','Version changed, retrying…'));
        queue();return;
      }
      if (result.error) throw result.error;
    }
    profile.setItem(prefix + item, JSON.stringify({ hash, revision }));
  }
  if(player!==account)return;
  if (incoming.length) {
    syncStage='restore';
    if (incoming.some((x) => profile.getItem(x.item) !== x.payload)) {
      label(t('Повторить синхронизацию','Retry sync'));
      return;
    }
    for (const { item, row, hash } of incoming) {
      if (row.payload === null) profile.removeItem(item);
      else profile.setItem(item, row.payload);
      profile.setItem(
        prefix + item,
        JSON.stringify({ hash, revision: row.revision }),
      );
      window.dispatchEvent(new CustomEvent("cloud-restore", { detail: item }));
    }
    if(incoming.some(x=>!x.item.startsWith("openreps:clock:")))location.reload();
  }
  label(t('Сохранено','Synced'));
}
function sync(choose = false) {
  if (!account) return;
  if (active) {
    if(choose)return active.then(()=>sync(true));
    queue();
    return active;
  }
  clearTimeout(timeout);timeout=null;
  lastRead=Date.now();
  active = reconcile(choose)
    .catch(error => {recordSyncError(error);label(t('Повторить','Retry'))})
    .finally(() => (active = null));
  return active;
}
function queue() {
  if (!account) return;
  clearTimeout(timeout);
  timeout = setTimeout(sync, 4000);
}
async function connect(session) {
  const id=session?.user.id;
  if(!id){
    if(owner)return switchPlayer(null);
    return label(t('Войти','Sign in'));
  }
  if(id!==owner){
    const guest=Object.keys(window.localStorage).filter(allowed);
    const dest='player/'+id+'/';
    const existing=Object.keys(window.localStorage).some(k=>k.startsWith(dest));
    const oldOwner=window.localStorage.getItem('tempoOwner');
    if(!owner&&!existing&&guest.length&&(!oldOwner||oldOwner===id)&&
      confirm(t('Скопировать гостевой прогресс и курсы в этот аккаунт? Отмена оставит их в гостевом режиме.','Copy guest progress and courses to this account? Cancel keeps them in guest mode.'))){
      for(const k of guest)window.localStorage.setItem(dest+k,window.localStorage.getItem(k));
    }
    return switchPlayer(id);
  }
  account=id;
  await sync();
}
function panel() {
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog account";
  dialog.innerHTML = account
    ? `<h2>${t('Синхронизация','Sync')}</h2><p></p><button id="sync">${t('Синхронизировать','Sync now')}</button> <button id="out">${t('Выйти','Sign out')}</button>`
    : `<form><h2>${t('Прогресс в облаке','Cloud progress')}</h2>
    <p>${t('Ваши курсы и прогресс будут доступны на других устройствах.','Your courses and progress will be available on your other devices.')}</p>
    <button type="button" id="google-login" hidden>${t('Войти через Google','Sign in with Google')}</button>
    <label>Email <input required type="email" autocomplete="email"></label>
    <label>${t("Пароль","Password")} <input required type="password" autocomplete="current-password" minlength="8"></label>
    <div class="presets"><button>${t('Войти','Sign in')}</button><button value="signup">${t('Создать аккаунт','Create account')}</button></div>
    <details><summary>${t('Вход по ссылке для команды Supabase','Supabase team email access')}</summary><button value="link" formnovalidate>${t('Получить ссылку для входа','Email a sign-in link')}</button></details>
    <p role="status"></p></form>`;
  const close = document.createElement("button");
  close.textContent = "Закрыть";
  close.onclick = () => dialog.close();
  dialog.append(close);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  showPage(dialog,'cloud');
  if (account) {
    const entries=diagnostics();
    if(entries.length){
      const details=document.createElement('details');
      const summary=document.createElement('summary');
      summary.textContent=t('Ошибки синхронизации в этой вкладке','Sync errors in this tab');
      details.append(summary);
      for(const entry of entries){
        const line=document.createElement('p');
        line.textContent=entry.time+' · '+entry.stage+' · '+entry.reason;
        details.append(line);
      }
      dialog.append(details);
    }
    client.auth
      .getSession()
      .then(
        ({ data }) =>
          (dialog.querySelector("p").textContent =
            (data.session?.user.email || "") +
            t(" · При выходе откроется гостевой профиль."," · Signing out returns you to the guest profile.")),
      );
    dialog.querySelector("#sync").onclick = () => {
      dialog.close();
      sync(true);
    };
    dialog.querySelector("#out").onclick = async () => {
      await sync();
      clearTimeout(timeout);
      const {error}=await client.auth.signOut({scope:'local'});
      if(error){dialog.querySelector('p').textContent=error.message;return}
      account = null;
      if(window.localStorage.getItem('tempo.active'))switchPlayer(null);
      dialog.close();
    };
    return;
  }
  const form = dialog.querySelector("form");
  const google=form.querySelector('#google-login');
  const message=form.querySelector('[role=status]');
  if(cancelled)message.textContent=t('Вход через Google отменён.','Google sign-in cancelled.');
  fetch(url+'/auth/v1/settings',{headers:{apikey:publishable},cache:'no-store'})
    .then(r=>r.ok?r.json():null)
    .then(settings=>{google.hidden=!settings?.external?.google})
    .catch(()=>{});
  google.onclick=async()=>{
    if(form.inert)return;
    form.inert=true;
    try{
      sessionStorage.setItem('tempo.google','pending');
      const {error}=await client.auth.signInWithOAuth({
        provider:'google',options:{redirectTo:callback,queryParams:{prompt:'select_account'}}
      });
      if(error)throw error;
    }catch{
      sessionStorage.removeItem('tempo.google');
      message.textContent=t('Не удалось открыть Google. Попробуйте ещё раз.','Could not open Google. Please try again.');
      form.inert=false;
    }
  };
  window.addEventListener('pageshow',()=>{form.inert=false},{once:true});
  form.onsubmit = async (e) => {
    e.preventDefault();
    const [email, password] = form.querySelectorAll("input");
    const status = form.querySelector("[role=status]");
    const signup = e.submitter?.value === "signup";
    if(form.inert)return;
    form.inert=true;
    status.textContent = t("Подключение…","Connecting…");
    const credentials = { email: email.value.trim(), password: password.value };
    try {
      if(e.submitter?.value==='link'){
        if(!email.checkValidity()){status.textContent=t('Проверьте адрес почты','Check your email address');return}
        const {error}=await client.auth.signInWithOtp({email:credentials.email,options:{emailRedirectTo:new URL('train.html',location.href).href}});
        if(error)throw error;
        status.textContent=t('Откройте ссылку из письма на этом устройстве.','Open the link from your email on this device.');
        return;
      }
      const { data, error } = signup
        ? await client.auth.signUp({...credentials,options:{emailRedirectTo:new URL("train.html",location.href).href}})
        : await client.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (!data.session) {
        status.textContent =
          t("Подтвердите email по ссылке из письма и войдите здесь.","Confirm your email, then sign in here.");
        return;
      }
      await connect(data.session);
      dialog.close();
    } catch (error) {
      status.textContent = /not authorized|email_address_not_authorized/i.test(error.code+' '+error.message)
        ? t('Почтовый сервис пока не отправляет письма на этот адрес. Можно продолжать как гость.','Email delivery is unavailable for this address. Guest training is still available.')
        : error.message;
    }finally{form.inert=false}
  };
}
if(button)button.onclick=panel;
setInterval(()=>{if(account&&!document.hidden&&!active&&Date.now()-lastRead>240000)sync()},60000);
client.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'&&owner&&window.localStorage.getItem('tempo.active'))switchPlayer(null);
  if(event==='SIGNED_IN'&&account&&session.user.id!==account)location.reload();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(Date.now()-lastRead>60000)queue()}else if(timeout)sync()});
window.addEventListener("tempo-save", (e) => {
  if(e.detail.startsWith('openreps:clock:')){
    if(document.hidden)sync();
  }else if(allowed(e.detail))queue();
});
window.addEventListener("online", queue);
window.addEventListener("focus", ()=>{if(Date.now()-lastRead>60000)queue()});
client.auth
  .getSession()
  .then(async({data})=>{
    if(returning){
      sessionStorage.removeItem('tempo.google');
      if(cancelled||authURL.searchParams.has('code'))history.replaceState(null,'',callback);
    }
    await connect(data.session);
    if(returning&&!data.session&&!owner){
      panel();
      if(!cancelled)document.querySelector('.account [role=status]').textContent=t('Вход через Google не завершён. Попробуйте ещё раз.','Google sign-in did not finish. Please retry.');
    }
  })
  .catch(() => label(t('Войти','Sign in')));

}
