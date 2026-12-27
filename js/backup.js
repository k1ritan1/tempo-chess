import {profile as localStorage,owner as profileOwner} from './profile.js';
const endpoint = "http://127.0.0.1:8771/progress";
const enabled = !profileOwner && location.origin === "http://127.0.0.1:8770";
const dirty = new Set(JSON.parse(localStorage.getItem("backup:dirty") || "[]"));
let writing = false;
function mark() {
  localStorage.setItem("backup:dirty", JSON.stringify([...dirty]));
}
async function flush() {
  if (!enabled || writing || !dirty.size) return;
  writing = true;
  const changes = Object.fromEntries(
    [...dirty].map((k) => [k, localStorage.getItem(k)]),
  );
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      body: JSON.stringify(changes),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw Error("Backup failed");
    for (const [k, v] of Object.entries(changes))
      if (localStorage.getItem(k) === v) dirty.delete(k);
    mark();
    writing = false;
    flush();
  } catch {
    writing = false;
  }
}
export function persist(key, value) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new CustomEvent("tempo-save", { detail: key }));
  if (enabled) {
    dirty.add(key);
    mark();
    flush();
  }
}
if (enabled) {
  try {
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(1500),
    });
    if (response.ok) {
      const snapshot = await response.json();
      for (const [k, v] of Object.entries(snapshot)) {
        if (!dirty.has(k) && localStorage.getItem(k) === null)
          localStorage.setItem(k, v);
      }
      for (const k of localStorage.keys()) {
        if (/^(tempo|openreps):/.test(k) && !(k in snapshot)) dirty.add(k);
      }
      mark();
      flush();
    }
  } catch {
    /* offline */
  }
  setInterval(flush, 10000);
}

window.addEventListener("cloud-restore", (event) => {
  if (enabled) {
    dirty.add(event.detail);
    mark();
    flush();
  }
});
