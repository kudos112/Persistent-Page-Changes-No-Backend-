// Content script: applies rules from website localStorage and supports element picking.
import { loadSiteRules, addRule, removeRule, clearRules, saveSiteRules } from "../shared/rules.js";
import { buildSelector } from "../shared/selector.js";

const HIGHLIGHT_ID = "__ppc_highlight__";
let pickerActive = false;
let pickerResolve = null;

function ensureHighlightBox() {
  let box = document.getElementById(HIGHLIGHT_ID);
  if (!box) {
    box = document.createElement("div");
    box.id = HIGHLIGHT_ID;
    Object.assign(box.style, {
      position: "fixed",
      zIndex: "2147483647",
      pointerEvents: "none",
      border: "2px solid #4f46e5",
      background: "rgba(79,70,229,0.08)",
      borderRadius: "6px",
      display: "none"
    });
    document.documentElement.appendChild(box);
  }
  return box;
}

function highlight(el) {
  const box = ensureHighlightBox();
  if (!el || !el.getBoundingClientRect) {
    box.style.display = "none";
    return;
  }
  const r = el.getBoundingClientRect();
  box.style.display = "block";
  box.style.left = `${Math.max(0, r.left)}px`;
  box.style.top = `${Math.max(0, r.top)}px`;
  box.style.width = `${Math.max(0, r.width)}px`;
  box.style.height = `${Math.max(0, r.height)}px`;
}

function applyRule(rule) {
  const els = [];
  try {
    els.push(...document.querySelectorAll(rule.selector));
  } catch {
    return;
  }

  for (const el of els) {
    if (!el) continue;
    switch (rule.action) {
      case "hide":
        el.style.setProperty("display", "none", "important");
        el.setAttribute("data-ppc-hidden", "1");
        break;
      case "text":
        if (typeof rule.value === "string") el.textContent = rule.value;
        el.setAttribute("data-ppc-text", "1");
        break;
      case "classAdd":
        if (typeof rule.value === "string") el.classList.add(rule.value);
        el.setAttribute("data-ppc-classadd", "1");
        break;
    }
  }
}

function applyAll() {
  const db = loadSiteRules();
  for (const r of db.rules) applyRule(r);
}

// Apply on load
applyAll();

// Re-apply on dynamic pages (SPAs)
const mo = new MutationObserver(() => {
  // Lightweight reapply — avoids heavy loops by batching.
  // For very large rule sets, consider indexing selectors.
  applyAll();
});
mo.observe(document.documentElement, { childList: true, subtree: true });

// Element picker
function startPicker() {
  if (pickerActive) return Promise.reject(new Error("Picker already active"));
  pickerActive = true;

  const box = ensureHighlightBox();
  box.style.display = "none";

  return new Promise((resolve, reject) => {
    pickerResolve = { resolve, reject };

    const onMove = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      highlight(el);
    };

    const onClick = (e) => {
      e.preventDefault();
      e.stopPropagation();

      const el = document.elementFromPoint(e.clientX, e.clientY);
      highlight(null);

      const selector = buildSelector(el);
      cleanup();
      if (!selector) return reject(new Error("Could not build selector"));
      resolve(selector);
    };

    const onKey = (e) => {
      if (e.key === "Escape") {
        highlight(null);
        cleanup();
        reject(new Error("Picker cancelled"));
      }
    };

    const cleanup = () => {
      pickerActive = false;
      pickerResolve = null;
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
      box.style.display = "none";
    };

    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
  });
}

// Message bridge for popup/options
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === "PPC_GET_RULES") {
        sendResponse({ ok: true, db: loadSiteRules() });
        return;
      }
      if (msg?.type === "PPC_ADD_RULE") {
        const rule = addRule(msg.payload);
        applyRule(rule);
        sendResponse({ ok: true, rule });
        return;
      }
      if (msg?.type === "PPC_REMOVE_RULE") {
        const db = removeRule(msg.payload.id);
        sendResponse({ ok: true, db });
        return;
      }
      if (msg?.type === "PPC_CLEAR_RULES") {
        clearRules();
        sendResponse({ ok: true });
        return;
      }
      if (msg?.type === "PPC_PICK_SELECTOR") {
        const selector = await startPicker();
        sendResponse({ ok: true, selector });
        return;
      }
      if (msg?.type === "PPC_IMPORT_DB") {
        // Replace entire DB from provided object
        const incoming = msg.payload?.db;
        if (!incoming || typeof incoming !== "object") throw new Error("Invalid import");
        saveSiteRules(incoming);
        applyAll();
        sendResponse({ ok: true });
        return;
      }
      sendResponse({ ok: false, error: "Unknown message" });
    } catch (e) {
      sendResponse({ ok: false, error: String(e?.message || e) });
    }
  })();
  return true;
});
