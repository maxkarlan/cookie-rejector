// Keeps a per-tab count on the toolbar badge and a short log of what was rejected.

const tabCounts = {}; // tabId -> count (also mirrored to storage.session so it survives SW restarts)

async function getCounts() {
  try {
    const { counts = {} } = await chrome.storage.session.get("counts");
    return counts;
  } catch {
    return tabCounts;
  }
}

async function setCount(tabId, n) {
  const counts = await getCounts();
  counts[tabId] = n;
  try {
    await chrome.storage.session.set({ counts });
  } catch {}
  chrome.action.setBadgeText({ tabId, text: n ? String(n) : "" });
  chrome.action.setBadgeBackgroundColor({ tabId, color: "#2e7d32" });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (msg.type === "rc-page" && tabId != null) {
    setCount(tabId, 0);
  } else if (msg.type === "rc-handled" && tabId != null) {
    (async () => {
      const counts = await getCounts();
      await setCount(tabId, (counts[tabId] || 0) + 1);
      const { log = [], total = 0 } = await chrome.storage.local.get(["log", "total"]);
      log.unshift({ site: msg.site, cmp: msg.cmp, method: msg.method, at: Date.now() });
      await chrome.storage.local.set({ log: log.slice(0, 50), total: total + 1 });
    })();
  } else if (msg.type === "rc-tab-count") {
    getCounts().then((c) => sendResponse({ count: c[msg.tabId] || 0 }));
    return true;
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const counts = await getCounts();
  delete counts[tabId];
  try {
    await chrome.storage.session.set({ counts });
  } catch {}
});
