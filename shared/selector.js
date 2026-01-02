// A pragmatic unique-ish CSS selector generator.
// It prefers IDs, then stable attributes, then nth-of-type paths.
// Not perfect for every site, but works well for most DOM personalization use cases.

const ATTRS = ["data-testid", "data-test", "data-qa", "aria-label", "name", "role", "title"];

function cssEscape(s) {
  // Basic escape for CSS identifiers
  return CSS && CSS.escape ? CSS.escape(s) : s.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function isUnique(selector, root = document) {
  try {
    return root.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
}

function candidateWithId(el) {
  if (!el.id) return null;
  const sel = `#${cssEscape(el.id)}`;
  return isUnique(sel) ? sel : null;
}

function candidateWithAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a);
    if (!v) continue;
    const sel = `${el.tagName.toLowerCase()}[${a}="${cssEscape(v)}"]`;
    if (isUnique(sel)) return sel;
  }
  return null;
}

function nthOfTypeSelector(el) {
  const tag = el.tagName.toLowerCase();
  const parent = el.parentElement;
  if (!parent) return tag;

  const siblings = Array.from(parent.children).filter(c => c.tagName === el.tagName);
  if (siblings.length === 1) return tag;

  const idx = siblings.indexOf(el) + 1;
  return `${tag}:nth-of-type(${idx})`;
}

export function buildSelector(el, { maxDepth = 6 } = {}) {
  if (!el || el.nodeType !== 1) return null;

  // Quick wins
  const byId = candidateWithId(el);
  if (byId) return byId;

  const byAttr = candidateWithAttrs(el);
  if (byAttr) return byAttr;

  // Build path upwards
  const parts = [];
  let cur = el;
  let depth = 0;
  while (cur && cur.nodeType === 1 && depth < maxDepth) {
    const idSel = candidateWithId(cur);
    if (idSel) {
      parts.unshift(idSel);
      break;
    }

    const attrSel = candidateWithAttrs(cur);
    if (attrSel) {
      parts.unshift(attrSel);
    } else {
      parts.unshift(nthOfTypeSelector(cur));
    }

    const sel = parts.join(" > ");
    if (isUnique(sel)) return sel;

    cur = cur.parentElement;
    depth++;
  }

  const finalSel = parts.join(" > ");
  return finalSel || null;
}
