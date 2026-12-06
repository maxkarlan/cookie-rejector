const $ = (id) => document.getElementById(id);

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = "";
  try {
    host = new URL(tab.url).hostname;
  } catch {}
  $("site").textContent = host || "this site";

  const settings = await chrome.storage.sync.get({ enabled: true, pausedSites: [] });
  $("enabled").checked = settings.enabled;
  $("paused").checked = settings.pausedSites.includes(host);
  $("paused").disabled = !host;

  $("enabled").addEventListener("change", async (e) => {
    await chrome.storage.sync.set({ enabled: e.target.checked });
    $("reloadHint").hidden = false;
  });

  $("paused").addEventListener("change", async (e) => {
    const { pausedSites = [] } = await chrome.storage.sync.get("pausedSites");
    const next = e.target.checked ? [...new Set([...pausedSites, host])] : pausedSites.filter((h) => h !== host);
    await chrome.storage.sync.set({ pausedSites: next });
    $("reloadHint").hidden = false;
  });

  if (tab && tab.id != null) {
    chrome.runtime.sendMessage({ type: "rc-tab-count", tabId: tab.id }, (r) => {
      if (r) $("tabCount").textContent = r.count;
    });
  }

  const { log = [], total = 0 } = await chrome.storage.local.get(["log", "total"]);
  $("total").textContent = total;
  if (log.length) {
    const ul = $("log");
    ul.textContent = "";
    for (const e of log.slice(0, 20)) {
      const li = document.createElement("li");
      li.textContent = `${e.site} · ${e.cmp}`;
      const small = document.createElement("small");
      small.textContent = `${e.method} · ${new Date(e.at).toLocaleString()}`;
      li.appendChild(small);
      ul.appendChild(li);
    }
  }
})();
