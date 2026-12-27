import "./backup.js";
const button = document.querySelector("#cloud");
const local = ['localhost','127.0.0.1'].includes(location.hostname);
const config = local ? await fetch('supabase.local.json').then(r=>r.ok?r.json():null).catch(()=>null) : null;
if (!config) {
  if (button) button.hidden=true;
} else {
  connectCloud(config);
}
function connectCloud({url,publishable}) {
const client = window.supabase.createClient(url, publishable);
const prefix = "sync:";
const allowed = (k) =>
  k !== "openreps:time" && /^(tempo:(?!last$)|openreps:)/.test(k);
let account, active, timeout;
function label(text) {
  if (button) button.textContent = text;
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
  label("Обновление…");
  const table = () => client.from("tempo_progress");
  const { data, error } = await table()
    .select("item,revision")
    .eq("player", player);
  if (error) throw error;
  const remote = new Map(data.map((row) => [row.item, row]));
  const keys = new Set([
    ...remote.keys(),
    ...Object.keys(localStorage).map((k) =>
      k.startsWith(prefix) ? k.slice(prefix.length) : k,
    ),
  ]);
  const incoming = [];
  for (const item of keys) {
    if (!allowed(item)) continue;
    const row = remote.get(item);
    const old = JSON.parse(localStorage.getItem(prefix + item) || "null");
    const payload = localStorage.getItem(item);
    const hash = await digest(payload);
    let revision = row?.revision;
    if (row && old?.revision === revision && hash === old.hash) continue;
    if (row && old?.revision !== revision) {
      const latest = await table()
        .select("payload")
        .eq("player", player)
        .eq("item", item)
        .eq("revision", revision)
        .single();
      if (latest.error) throw latest.error;
      row.payload = latest.data.payload;
    }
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
          label("Выбрать версию");
          return;
        }
        const choice = prompt(
          "Две версии " +
            item +
            ". Введите 1 для облака или 2 для этого устройства.",
        );
        if (!["1", "2"].includes(choice)) {
          label("Выбрать версию");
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
      const request = row
        ? table()
            .update({ payload, revision })
            .eq("player", player)
            .eq("item", item)
            .eq("revision", row.revision)
        : table().insert({ player, item, payload, revision });
      const result = await request.select("revision").single();
      if (result.error) throw result.error;
    }
    localStorage.setItem(prefix + item, JSON.stringify({ hash, revision }));
  }
  if (incoming.length) {
    if (incoming.some((x) => localStorage.getItem(x.item) !== x.payload)) {
      label("Повторить синхронизацию");
      return;
    }
    for (const { item, row, hash } of incoming) {
      if (row.payload === null) localStorage.removeItem(item);
      else localStorage.setItem(item, row.payload);
      localStorage.setItem(
        prefix + item,
        JSON.stringify({ hash, revision: row.revision }),
      );
      window.dispatchEvent(new CustomEvent("cloud-restore", { detail: item }));
    }
    location.reload();
  }
  label("Сохранено");
}
function sync(choose = false) {
  if (!account) return;
  if (active) {
    queue();
    return active;
  }
  active = reconcile(choose)
    .catch(() => label("Повторить"))
    .finally(() => (active = null));
  return active;
}
function queue() {
  if (!account) return;
  clearTimeout(timeout);
  timeout = setTimeout(sync, 1400);
}
async function connect(session) {
  if (!session) {
    label("Войти");
    return;
  }
  const owner = localStorage.getItem("tempoOwner");
  if (owner && owner !== session.user.id) {
    await client.auth.signOut({ scope: "local" });
    throw Error("Для другого аккаунта используйте отдельный профиль браузера.");
  }
  account = session.user.id;
  localStorage.setItem("tempoOwner", account);
  await sync();
}
function panel() {
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog";
  dialog.innerHTML = account
    ? `<h2>Синхронизация</h2><p></p><button id="sync">Синхронизировать</button> <button id="out">Выйти</button>`
    : `<form><h2>Прогресс в облаке</h2>
    <p>После входа курсы и прогресс этого браузера будут синхронизироваться с вашим аккаунтом.</p>
    <label>Email <input required type="email" autocomplete="email"></label>
    <label>Пароль <input required type="password" autocomplete="current-password" minlength="8"></label>
    <div class="presets"><button>Войти</button><button value="signup">Создать аккаунт</button></div>
    <p role="status"></p></form>`;
  const close = document.createElement("button");
  close.textContent = "Закрыть";
  close.onclick = () => dialog.close();
  dialog.append(close);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  if (account) {
    client.auth
      .getSession()
      .then(
        ({ data }) =>
          (dialog.querySelector("p").textContent =
            (data.session?.user.email || "") +
            " · При выходе локальный прогресс останется на устройстве."),
      );
    dialog.querySelector("#sync").onclick = () => {
      dialog.close();
      sync(true);
    };
    dialog.querySelector("#out").onclick = async () => {
      await active;
      await client.auth.signOut({ scope: "local" });
      account = null;
      label("Войти");
      dialog.close();
    };
    return;
  }
  const form = dialog.querySelector("form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const [email, password] = form.querySelectorAll("input");
    const status = form.querySelector("[role=status]");
    const signup = e.submitter?.value === "signup";
    status.textContent = "Подключение…";
    const credentials = { email: email.value.trim(), password: password.value };
    try {
      const { data, error } = signup
        ? await client.auth.signUp(credentials)
        : await client.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (!data.session) {
        status.textContent =
          "Подтвердите email по ссылке из письма и войдите здесь.";
        return;
      }
      await connect(data.session);
      dialog.close();
    } catch (error) {
      status.textContent = error.message;
    }
  };
}
if (button) button.onclick = panel;
window.addEventListener("tempo-save", (e) => {
  if (allowed(e.detail)) queue();
});
window.addEventListener("online", queue);
window.addEventListener("focus", queue);
client.auth
  .getSession()
  .then(({ data }) => connect(data.session))
  .catch(() => label("Войти"));

}
