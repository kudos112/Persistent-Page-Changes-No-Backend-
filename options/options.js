const $ = (id) => document.getElementById(id);

function setStatus(msg, bad = false) {
  const el = $("status");
  el.textContent = msg || "";
  el.style.color = bad ? "#b91c1c" : "#111827";
}

function urlToOrigin(url) {
  const u = new URL(url);
  return u.origin;
}

async function getDbFromSite(origin) {
  // Inject a tiny function to read that site's localStorage key.
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // We must open the target site in a tab to access its localStorage
  // (Chrome security prevents reading arbitrary origins without a tab context).
  // We'll create a temporary tab, read, then close.
  const tmp = await chrome.tabs.create({ url: origin, active: false });

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tmp.id },
      func: () => {
        const key = "__ppc_rules_v1__";
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : { v: 1, updatedAt: Date.now(), rules: [] };
      }
    });
    return result;
  } finally {
    await chrome.tabs.remove(tmp.id);
  }
}

async function setDbToSite(origin, db) {
  const tmp = await chrome.tabs.create({ url: origin, active: false });
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tmp.id },
      func: (dbObj) => {
        const key = "__ppc_rules_v1__";
        localStorage.setItem(key, JSON.stringify(dbObj));
      },
      args: [db]
    });

    // Also trigger apply by messaging the content script once the tab loads.
    // This is best-effort; even if it fails, rules will apply on next visit.
    try {
      await chrome.tabs.sendMessage(tmp.id, { type: "PPC_IMPORT_DB", payload: { db } });
    } catch {}
  } finally {
    await chrome.tabs.remove(tmp.id);
  }
}

$("export").addEventListener("click", async () => {
  setStatus("");
  const url = $("url").value.trim();
  if (!url) return setStatus("Please provide a site URL to export from.", true);

  try {
    const origin = urlToOrigin(url);
    const db = await getDbFromSite(origin);

    $("exportPreview").textContent = JSON.stringify(db, null, 2);

    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const blobUrl = URL.createObjectURL(blob);

    await chrome.downloads.download({
      url: blobUrl,
      filename: `ppc-backup-${new URL(origin).hostname}.json`,
      saveAs: true
    });

    setStatus("Exported. JSON downloaded.");
  } catch (e) {
    setStatus(`Export failed: ${String(e.message || e)}`, true);
  }
});

$("import").addEventListener("click", async () => {
  setStatus("");
  const url = $("importUrl").value.trim();
  const raw = $("json").value.trim();
  if (!url) return setStatus("Please provide a target site URL to import into.", true);
  if (!raw) return setStatus("Please paste JSON to import.", true);

  try {
    const origin = urlToOrigin(url);
    const db = JSON.parse(raw);
    if (!db || typeof db !== "object" || !Array.isArray(db.rules)) {
      throw new Error("Invalid JSON format (expected { rules: [...] })");
    }
    await setDbToSite(origin, db);
    setStatus("Imported. Rules will be applied on next visit (and immediately in many cases).");
  } catch (e) {
    setStatus(`Import failed: ${String(e.message || e)}`, true);
  }
});
