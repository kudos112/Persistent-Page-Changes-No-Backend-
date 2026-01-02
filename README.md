# Persistent Page Changes (Chrome Extension, MV3) — No Backend

This extension demonstrates a practical technique to **restore page-modification rules after uninstall/reinstall**
**without** using a backend or cloud storage:

✅ Rules are stored in the **website's own localStorage** (per-site)  
✅ Website storage **survives extension uninstall**  
✅ On reinstall, visiting the site automatically re-applies rules

## What this extension can do (per-site)
- Hide elements
- Replace text
- Add a CSS class
- Pick elements visually (selector picker)
- Export/Import JSON (portable backup)

> Note: If a user clears a website's storage/cookies, the site's localStorage is removed and rules are lost.

---

## Install (Developer Mode)
1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select this folder: `persistent-page-changes-extension/`

## Usage
1. Open any website
2. Click the extension icon
3. Click **Pick** and choose an element on the page (Esc cancels)
4. Choose an action (Hide / Text / Class)
5. Click **Save Rule**
6. Refresh the page → rule remains applied
7. Uninstall the extension, reinstall it, revisit the site → rule is restored automatically

## Export/Import
- Click **Open Export/Import** from the popup or open the Options page
- Export rules from a site → downloads a JSON backup
- Import rules into a site → writes the JSON into that site's localStorage

## Where rules are stored
- Key: `__ppc_rules_v1__` in the website's `localStorage`
- Format:
  ```json
  {
    "v": 1,
    "updatedAt": 1700000000000,
    "rules": [
      { "id": "...", "selector": "#ad", "action": "hide", "value": null, "createdAt": 1700000000000 }
    ]
  }
  ```

## Production notes
- Selector generation is heuristic; for complex SPAs, consider storing multiple fallback selectors
- For large rule sets, index by host and throttle MutationObserver re-apply
- For mission-critical persistence, add backend sync (optional)

## License
MIT
# Persistent-Page-Changes-No-Backend-
