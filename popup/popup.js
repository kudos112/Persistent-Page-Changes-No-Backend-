const $ = (id) => document.getElementById(id);

const actionEl = $("action");
const selectorEl = $("selector");
const valueEl = $("value");
const valueRow = $("valueRow");
const statusEl = $("status");
const rulesEl = $("rules");
const siteInfoEl = $("siteInfo");

function setStatus(msg, bad = false) {
  statusEl.textContent = msg || "";
  statusEl.className = bad ? "status bad" : "status";
}

function withActiveTab(fn) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.id) return fn(new Error("No active tab"));
    fn(null, tab);
  });
}

function sendToTab(tabId, msg) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, msg, (res) => resolve(res));
  });
}

function formatAction(a) {
  if (a === "hide") return "Hide";
  if (a === "text") return "Text";
  if (a === "classAdd") return "Class";
  return a;
}

function toggleValueInput() {
  const a = actionEl.value;
  valueRow.style.display = (a === "hide") ? "none" : "block";
  valueEl.placeholder = a === "text" ? "Replacement text" : a === "classAdd" ? "CSS class to add" : "";
}

actionEl.addEventListener("change", toggleValueInput);
toggleValueInput();

async function refresh() {
  setStatus("");
  rulesEl.innerHTML = "";
  withActiveTab(async (err, tab) => {
    if (err) return setStatus(err.message, true);

    const res = await sendToTab(tab.id, { type: "PPC_GET_RULES" });
    if (!res?.ok) return setStatus(res?.error || "Failed to read rules", true);

    const host = (() => { try { return new URL(tab.url).host; } catch { return ""; } })();
    siteInfoEl.textContent = host ? `Site: ${host}` : "";

    const rules = res.db?.rules || [];
    if (!rules.length) {
      rulesEl.innerHTML = '<div class="hint">No rules saved for this site yet.</div>';
      return;
    }

    for (const r of rules) {
      const div = document.createElement("div");
      div.className = "rule";
      div.innerHTML = `
        <div class="ruleTop">
          <div>
            <span class="pill">${formatAction(r.action)}</span>
            <div class="sel">${r.selector}</div>
            ${r.value ? `<div class="val"><b>Value:</b> ${String(r.value)}</div>` : ""}
          </div>
          <button class="smallBtn" data-id="${r.id}">Remove</button>
        </div>
      `;
      div.querySelector("button").addEventListener("click", async () => {
        const id = r.id;
        const delRes = await sendToTab(tab.id, { type: "PPC_REMOVE_RULE", payload: { id } });
        if (!delRes?.ok) return setStatus(delRes?.error || "Failed to remove", true);
        refresh();
      });
      rulesEl.appendChild(div);
    }
  });
}

$("refresh").addEventListener("click", refresh);

$("save").addEventListener("click", () => {
  setStatus("");
  const payload = {
    selector: selectorEl.value.trim(),
    action: actionEl.value,
    value: valueEl.value.trim() || undefined
  };

  if (!payload.selector) return setStatus("Selector is required.", true);
  if (payload.action !== "hide" && !payload.value) return setStatus("Value is required for this action.", true);

  withActiveTab(async (err, tab) => {
    if (err) return setStatus(err.message, true);
    const res = await sendToTab(tab.id, { type: "PPC_ADD_RULE", payload });
    if (!res?.ok) return setStatus(res?.error || "Failed to save", true);
    setStatus("Saved. Rule applied to the page.");
    selectorEl.value = "";
    valueEl.value = "";
    refresh();
  });
});

$("clear").addEventListener("click", () => {
  setStatus("");
  withActiveTab(async (err, tab) => {
    if (err) return setStatus(err.message, true);
    const res = await sendToTab(tab.id, { type: "PPC_CLEAR_RULES" });
    if (!res?.ok) return setStatus(res?.error || "Failed to clear", true);
    setStatus("Cleared rules for this site.");
    refresh();
  });
});

$("pick").addEventListener("click", () => {
  setStatus("Pick mode: click an element on the page (Esc to cancel).");
  withActiveTab(async (err, tab) => {
    if (err) return setStatus(err.message, true);
    const res = await sendToTab(tab.id, { type: "PPC_PICK_SELECTOR" });
    if (!res?.ok) return setStatus(res?.error || "Picker failed", true);
    selectorEl.value = res.selector;
    setStatus("Selector captured. Now choose action and Save Rule.");
  });
});

refresh();
