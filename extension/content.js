// Reject Cookies - content script.
// Order of attempts on every page (and every frame, since many CMPs live in iframes):
//   1. Known CMP rules (rules.js): click "Reject all" / "Necessary only".
//   2. Generic: any reject-worded button inside a cookie/consent context.
//   3. Open the preferences panel, switch every optional toggle off, click "Save my choices".
//   4. Last resort: hide the banner and unlock page scrolling. Nothing is accepted.
// The extension never clicks a button whose label reads as "accept/agree/allow".

(() => {
  if (window.__rejectCookiesLoaded) return;
  window.__rejectCookiesLoaded = true;

  const RULES = self.RC_RULES || [];
  const SHADOW_HOSTS = self.RC_SHADOW_HOSTS || [];
  const IS_TOP = window === window.top;

  const DEBUG = false;
  const log = (...a) => DEBUG && console.log("[RejectCookies]", ...a);

  // ---------- text classification ----------

  // Labels that mean "reject" / "only what's necessary". Checked before ACCEPT_RE,
  // so "Accept only necessary" or "Continue without accepting" count as reject.
  const REJECT_RE = new RegExp(
    [
      "reject", "decline", "\\bdeny\\b", "deny all", "refuse", "disagree", "object to all", "object all",
      "do not (accept|agree|consent|sell)", "don['’]t (accept|agree|consent)", "i do not accept",
      "without (accepting|agreeing|consent)", "continue without",
      "(necessary|essentials?|required|functional|strictly necessary)( cookies)? only",
      "only (the )?(strictly )?(necessary|essential|required)",
      "(use|allow|accept|save) (only )?(the )?(strictly )?(necessary|essentials?|required)( cookies)?( only)?$",
      "no,? thanks", "opt[ -]?out",
      // German
      "ablehnen", "nicht (akzeptieren|zustimmen|einverstanden)", "nur (technisch )?(notwendige|erforderliche|essenzielle|notwendigen)", "verweigern",
      // French
      "refuser", "tout refuser", "je refuse", "continuer sans accepter", "uniquement (les )?(cookies )?(n[ée]cessaires|essentiels)",
      // Spanish / Portuguese / Italian
      "rechaz", "solo (las )?(necesarias|esenciales)", "rejeitar", "recusar", "apenas (os )?(necess[áa]rios|essenciais)",
      "rifiut", "solo (i )?(necessari|essenziali)", "continua senza accettare",
      // Dutch / Nordic / Polish / Czech / Hungarian / Finnish
      "weigeren", "afwijzen", "alleen (noodzakelijke|functionele|essenti[eë]le)", "niet accepteren",
      "avvisa", "avböj", "afvis", "avslå", "kun nødvendige", "endast nödvändiga", "hylkää", "vain välttämättömät",
      "odrzu[cć]", "tylko niezbędne", "odmítnout", "pouze nezbytné", "elutasít", "csak a szükséges"
    ].join("|"),
    "i"
  );

  const ACCEPT_RE = new RegExp(
    [
      "accept", "agree", "\\ballow\\b", "consent", "got it", "^ok(ay)?\\b", "^yes\\b", "understood", "i understand",
      "that['’]s ok", "sounds good", "continue$", "close and accept", "enable all",
      "akzept", "zustimm", "einverstanden", "erlauben", "alle zulassen", "annehmen",
      "accepter", "j['’]accepte", "d['’]accord", "autoriser", "tout accepter",
      "acept", "permitir", "aceitar", "concordo", "accett", "acconsent", "consenti",
      "accepteren", "akkoord", "toestaan", "akceptuj", "zgadzam", "zaakceptuj", "godkänn", "acceptera", "tillåt",
      "godta", "tillad", "hyväksy", "souhlas", "přijmout", "elfogad", "egyetért"
    ].join("|"),
    "i"
  );

  // Strong "accept everything" wording; used to guard "save my choices" buttons.
  const ACCEPT_ALL_RE = /(accept|allow|agree|enable|consent)\w*\s+(to\s+)?(all|everything)|alle (akzeptieren|zulassen|annehmen)|tout accepter|aceptar todo|accetta tutt|aceitar tud|alles accepteren|accept & close|accept and close/i;

  const SETTINGS_RE = /^(manage|customi[sz]e|cookie settings|settings|preferences|options|more options|manage (my )?(cookies|preferences|options|settings|choices)|let me choose|show purposes|update (my )?(preferences|settings|choices)|change (my )?(preferences|settings)|einstellungen|anpassen|mehr optionen|param[eé]tr|personnaliser|g[ée]rer|configurar|personalizar|gestisci|personalizza|opzioni|instellingen|aanpassen|ustawienia|inställningar|indstillinger|asetukset)\b/i;

  const SETTINGS_WORD_RE = /manage|settings|preferences|options|customi[sz]e|einstellungen|anpassen|param[eé]tr|g[ée]rer|personnaliser|configurar|personalizar|gestisci|instellingen/i;
  const ACCEPT_VERB_RE = /accept|agree|\ballow\b|akzept|zustimm|accepter|acept|accett|aceitar|accepteren|akceptuj/i;

  const SAVE_RE = /save|confirm (my )?(choices|selection|preferences|settings)|submit|apply|speichern|auswahl (best[äa]tigen|übernehmen)|enregistrer|confirmer|valider|guardar|confirmar|salva|conferma|opslaan|bevestig|zapisz|potwierd[zź]|spara|gem|tallenna|uložit|mentés/i;

  const COOKIE_CONTEXT_RE = /cookie|consent|gdpr|ccpa|privacy|tracking|tracker|personal data|our partners|vendors|datenschutz|einwilligung|zustimmung|confidentialit|consentement|traceurs|privacidad|consentimiento|riservatezza|consenso|privacidade|consentimento|toestemming|prywatno|zgod|samtycke|integritet|samtykke|evästee|souhlas|süti|adatvédel/i;

  const STRONG_COOKIE_RE = /cookie|consent|gdpr|einwilligung|consentement|consentimiento|consenso|consentimento|toestemming|samtycke|samtykke|evästee|süti/i;

  const labelOf = (el) => {
    const t =
      (el.getAttribute && (el.getAttribute("aria-label") || "")) ||
      (el.value && typeof el.value === "string" && el.tagName === "INPUT" ? el.value : "") ||
      el.textContent ||
      (el.getAttribute && el.getAttribute("title")) ||
      "";
    return t.replace(/\s+/g, " ").trim();
  };

  // The one rule the whole extension rests on.
  function isSafeToClick(el, purpose) {
    const label = labelOf(el);
    // Also consider visible text when aria-label differs from it.
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    const labels = [label, text].filter(Boolean);
    if (purpose === "reject") {
      // Must read as a reject action, or be a rule-specific selector whose label at least isn't accept-like.
      return labels.every((l) => REJECT_RE.test(l) || !ACCEPT_RE.test(l));
    }
    if (purpose === "save") {
      return labels.every((l) => !ACCEPT_ALL_RE.test(l));
    }
    if (purpose === "settings") {
      // "Manage consent" is fine; "Accept" / "Agree" / "Allow" are not.
      return labels.every(
        (l) => REJECT_RE.test(l) || !ACCEPT_RE.test(l) || (SETTINGS_WORD_RE.test(l) && !ACCEPT_VERB_RE.test(l))
      );
    }
    return false;
  }

  // Don't follow links that leave the page (e.g. "Privacy policy").
  function isNavigatingLink(el) {
    const a = el.closest && el.closest("a[href]");
    if (!a) return false;
    const href = a.getAttribute("href").trim();
    if (!href || href === "#" || href.startsWith("#") || href.toLowerCase().startsWith("javascript:")) return false;
    try {
      const u = new URL(href, location.href);
      return !(u.origin === location.origin && u.pathname === location.pathname && u.search === location.search);
    } catch {
      return true;
    }
  }

  // ---------- DOM helpers ----------

  function collectRoots() {
    const roots = [document];
    const seen = new Set();
    const addShadow = (el) => {
      if (el && el.shadowRoot && !seen.has(el.shadowRoot)) {
        seen.add(el.shadowRoot);
        roots.push(el.shadowRoot);
        // one level of nesting inside shadow roots
        el.shadowRoot.querySelectorAll("*").forEach((c) => {
          if (c.shadowRoot && !seen.has(c.shadowRoot)) {
            seen.add(c.shadowRoot);
            roots.push(c.shadowRoot);
          }
        });
      }
    };
    if (document.body) {
      // Shadow hosts near the top of the tree (where CMPs mount).
      const walk = (node, depth) => {
        for (const c of node.children) {
          addShadow(c);
          if (depth < 3) walk(c, depth + 1);
        }
      };
      walk(document.body, 0);
      for (const sel of SHADOW_HOSTS) {
        try {
          document.querySelectorAll(sel).forEach(addShadow);
        } catch {}
      }
    }
    return roots;
  }

  function queryAll(selectors, roots) {
    const out = [];
    for (const root of roots) {
      for (const sel of selectors) {
        try {
          root.querySelectorAll(sel).forEach((el) => out.push(el));
        } catch {}
      }
    }
    return out;
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const rects = el.getClientRects();
    if (!rects.length) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    let node = el;
    while (node && node.nodeType === 1) {
      const cs = getComputedStyle(node);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
      node = node.parentElement || (node.getRootNode && node.getRootNode().host) || null;
    }
    return true;
  }

  // textContent ignores shadow DOM; banners rendered into a shadow root on the host
  // element itself (DataGrail, Usercentrics...) need their shadow text too.
  const deepText = (el) => (el.textContent || "") + (el.shadowRoot ? " " + (el.shadowRoot.textContent || "") : "");

  // querySelectorAll over an element and, if it hosts one, its shadow root.
  const deepQuery = (el, sel) => [...el.querySelectorAll(sel), ...(el.shadowRoot ? el.shadowRoot.querySelectorAll(sel) : [])];

  const parentAcrossShadow = (el) => el.parentElement || (el.getRootNode && el.getRootNode().host) || null;

  // ---------- clicking ----------

  const clickHistory = new WeakMap(); // el -> {count, last}

  function canClickAgain(el) {
    const h = clickHistory.get(el);
    if (!h) return true;
    return h.count < 3 && Date.now() - h.last > 1500;
  }

  function doClick(el) {
    const h = clickHistory.get(el) || { count: 0, last: 0 };
    h.count++;
    h.last = Date.now();
    clickHistory.set(el, h);
    try {
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    } catch {}
    el.click();
  }

  function tryClick(selectors, roots, purpose) {
    for (const el of queryAll(selectors, roots)) {
      if (!isVisible(el) || !canClickAgain(el) || isNavigatingLink(el)) continue;
      if (!isSafeToClick(el, purpose)) {
        log("refused unsafe", purpose, labelOf(el));
        continue;
      }
      log("click", purpose, labelOf(el));
      doClick(el);
      return el;
    }
    return null;
  }

  function uncheck(el) {
    const isOn = () =>
      el.matches("input") ? el.checked : el.getAttribute("aria-checked") === "true" || el.getAttribute("aria-pressed") === "true";
    if (!isOn()) return false;
    try {
      el.click();
    } catch {}
    if (isOn() && el.matches("input")) {
      el.checked = false;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }

  const CLICKABLE =
    "button, a, [role=button], [role=link], input[type=button], input[type=submit], [tabindex]:not([tabindex='-1']), .btn, [class*=button i]";

  // Reject-worded buttons that sit inside a cookie/consent context.
  function findGenericRejectButtons(roots) {
    const found = [];
    for (const root of roots) {
      root.querySelectorAll(CLICKABLE).forEach((el) => {
        const label = labelOf(el);
        if (!label || label.length > 60 || !REJECT_RE.test(label)) return;
        // Don't pick an outer wrapper whose inner button is the real target.
        if (el.querySelector && el.querySelector("button, a, [role=button]")) return;
        if (!isVisible(el) || !canClickAgain(el) || isNavigatingLink(el)) return;
        if (!inCookieContext(el)) return;
        found.push({ el, score: scoreReject(label) });
      });
    }
    return found.sort((a, b) => b.score - a.score);
  }

  function scoreReject(label) {
    if (/(reject|decline|deny|refuse|object to) all|alle ablehnen|tout refuser|rechazar todo|rifiuta tutt/i.test(label)) return 3;
    if (/necessary|essential|required|notwendig|erforderlich|n[ée]cessaire|necesari|necessari|noodzakelijk/i.test(label)) return 2;
    if (/no,? thanks|opt[ -]?out|continue without/i.test(label)) return 0;
    return 1;
  }

  const idClass = (node) =>
    (node.id || "") + " " + (typeof node.className === "string" ? node.className : "");

  // A reject button counts only if it sits in an element that both mentions cookies/consent
  // AND looks like a banner (fixed/sticky, a dialog, or named cookie/consent/cmp).
  // This keeps the extension away from ordinary "Decline" buttons in page content.
  function inCookieContext(el) {
    let node = parentAcrossShadow(el);
    let textOk = false;
    let bannerOk = false;
    for (let i = 0; node && i < 14; i++) {
      if (node === document.documentElement || node === document.body) break;
      const text = deepText(node);
      if (text.length > 8000) break;
      if (!textOk && STRONG_COOKIE_RE.test(text)) textOk = true;
      if (!bannerOk) {
        if (/cookie|consent|gdpr|\bcmp|privacy/i.test(idClass(node))) bannerOk = true;
        else if (node.matches("dialog, [role=dialog], [role=alertdialog], [aria-modal=true]")) bannerOk = true;
        else {
          const pos = getComputedStyle(node).position;
          if (pos === "fixed" || pos === "sticky") bannerOk = true;
        }
      }
      if (textOk && bannerOk) return true;
      node = parentAcrossShadow(node);
    }
    return isConsentIframe();
  }

  // A small iframe whose whole content is a consent dialog (Sourcepoint, TrustArc, ...).
  function isConsentIframe() {
    if (IS_TOP || !document.body) return false;
    const t = document.body.textContent || "";
    return t.length < 8000 && STRONG_COOKIE_RE.test(t);
  }

  const BANNER_SEL =
    "[id*=cookie i], [class*=cookie i], [id*=consent i], [class*=consent i], [id*=gdpr i], [class*=gdpr i], [id*=privacy i], [class*=privacy-banner i], [aria-label*=cookie i], [aria-label*=consent i], [aria-describedby*=cookie i], [role=dialog], [role=alertdialog], [aria-modal=true]";

  // A visible, fixed/sticky (or modal) element that talks about cookies and has buttons.
  function findGenericBanner(roots) {
    for (const root of roots) {
      for (const el of root.querySelectorAll(BANNER_SEL)) {
        if (el === document.body || el === document.documentElement) continue;
        const text = deepText(el);
        if (text.length < 20 || text.length > 6000 || !STRONG_COOKIE_RE.test(text)) continue;
        const btnSel = "button, a, [role=button], input[type=button], input[type=submit]";
        if (!el.querySelector(btnSel) && !(el.shadowRoot && el.shadowRoot.querySelector(btnSel))) continue;
        if (!isVisible(el)) continue;
        let banner = null;
        let node = el;
        for (let i = 0; node && node !== document.body && i < 10; i++) {
          const pos = getComputedStyle(node).position;
          if (pos === "fixed" || pos === "sticky") banner = node;
          node = parentAcrossShadow(node);
        }
        if (!banner && (el.matches("[role=dialog], [role=alertdialog], [aria-modal=true], dialog"))) banner = el;
        if (banner && deepText(banner).length <= 8000) return banner;
      }
    }
    // Second pass: banners with no telltale id/class. Use their Accept / Settings buttons
    // as landmarks (never clicked) and climb to the fixed/sticky/dialog box around them.
    for (const root of roots) {
      for (const el of root.querySelectorAll(CLICKABLE)) {
        const l = labelOf(el);
        if (!l || l.length > 40 || !(ACCEPT_RE.test(l) || SETTINGS_RE.test(l))) continue;
        let node = parentAcrossShadow(el);
        let banner = null;
        for (let i = 0; node && node !== document.body && i < 12; i++) {
          if (deepText(node).length > 8000) break;
          const pos = getComputedStyle(node).position;
          if (pos === "fixed" || pos === "sticky" || node.matches("dialog, [role=dialog], [role=alertdialog], [aria-modal=true]")) banner = node;
          node = parentAcrossShadow(node);
        }
        if (banner && STRONG_COOKIE_RE.test(deepText(banner)) && isVisible(banner)) return banner;
      }
    }
    return null;
  }

  function hide(el) {
    el.style.setProperty("display", "none", "important");
    el.setAttribute("data-reject-cookies-hidden", "1");
  }

  function unlockScroll() {
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      const cs = getComputedStyle(el);
      if (cs.overflow === "hidden" || cs.overflowY === "hidden") el.style.setProperty("overflow", "auto", "important");
      if (cs.position === "fixed" && el === document.body) el.style.setProperty("position", "static", "important");
    }
  }

  // ---------- reporting ----------

  const reported = new Set();
  function report(cmp, method) {
    const key = cmp + "|" + method;
    if (reported.has(key)) return;
    reported.add(key);
    log("handled", cmp, method);
    try {
      chrome.runtime.sendMessage({ type: "rc-handled", cmp, method, site: topHost() });
    } catch {}
  }

  function topHost() {
    try {
      if (IS_TOP) return location.hostname;
      const ao = location.ancestorOrigins;
      if (ao && ao.length) return new URL(ao[ao.length - 1]).hostname;
    } catch {}
    return location.hostname;
  }

  // ---------- main loop ----------

  const HIDE_AFTER_MS = 5000; // banner visible this long with nothing to click -> hide it
  const CLICK_DELAY_MS = 400; // let the CMP attach its handlers before clicking
  const ruleState = new Map();
  const generic = { firstSeen: 0, settingsOpened: 0, saved: false, hidden: false };

  function stateFor(rule) {
    if (!ruleState.has(rule.name)) ruleState.set(rule.name, { firstSeen: 0, settingsOpened: 0, saved: false, hidden: false });
    return ruleState.get(rule.name);
  }

  function visibleMatch(selectors, roots) {
    return queryAll(selectors, roots).find(isVisible) || null;
  }

  function handleRule(rule, roots, now) {
    const container = visibleMatch(rule.detect, roots);
    const st = stateFor(rule);
    if (!container) return false;
    if (!st.firstSeen) st.firstSeen = now;
    if (now - st.firstSeen < CLICK_DELAY_MS) return true;

    if (tryClick(rule.reject, roots, "reject")) return report(rule.name, "rejected"), true;

    if (rule.textReject) {
      const cand = findGenericRejectButtons(roots).find(({ el }) => container.contains(el) || (el.getRootNode() !== document && container.contains(el.getRootNode().host)) || !IS_TOP);
      if (cand && isSafeToClick(cand.el, "reject")) {
        doClick(cand.el);
        return report(rule.name, "rejected"), true;
      }
    }

    if (rule.save && !st.saved && (st.settingsOpened ? now - st.settingsOpened > 700 : rule.saveWithoutSettings)) {
      const toggles = queryAll(rule.save.toggles, roots);
      const btn = queryAll(rule.save.button, roots).find((b) => isVisible(b) && isSafeToClick(b, "save"));
      if (btn) {
        toggles.forEach(uncheck);
        doClick(btn);
        st.saved = true;
        return report(rule.name, "saved choices with everything off"), true;
      }
    }

    if (rule.settings && !st.settingsOpened && now - st.firstSeen > 600) {
      if (tryClick(rule.settings, roots, "settings")) {
        st.settingsOpened = now;
        return true;
      }
    }

    if (!st.hidden && now - st.firstSeen > HIDE_AFTER_MS) {
      queryAll(rule.hide || rule.detect, roots).forEach(hide);
      unlockScroll();
      st.hidden = true;
      report(rule.name, "hidden (no reject option found)");
      return false;
    }
    return true;
  }

  function handleGeneric(roots, now) {
    const buttons = findGenericRejectButtons(roots);
    if (buttons.length) {
      const { el } = buttons[0];
      if (isSafeToClick(el, "reject")) {
        if (!generic.firstSeen) generic.firstSeen = now;
        if (now - generic.firstSeen < CLICK_DELAY_MS) return true;
        doClick(el);
        report("Generic banner", "rejected");
        return true;
      }
    }

    const banner = findGenericBanner(roots);
    if (!banner) return false;
    if (!generic.firstSeen) generic.firstSeen = now;

    // Open preferences once, then switch everything off and save.
    if (!generic.settingsOpened && now - generic.firstSeen > 800) {
      const s = deepQuery(banner, CLICKABLE).find((el) => {
        const l = labelOf(el);
        return l.length < 50 && SETTINGS_RE.test(l) && isVisible(el) && !isNavigatingLink(el) && isSafeToClick(el, "settings");
      });
      if (s) {
        doClick(s);
        generic.settingsOpened = now;
        return true;
      }
    }

    if (generic.settingsOpened && !generic.saved && now - generic.settingsOpened > 800) {
      const panel = findGenericBanner(roots) || banner;
      const save = deepQuery(panel, CLICKABLE).find((el) => {
        const l = labelOf(el);
        return l.length < 50 && SAVE_RE.test(l) && isVisible(el) && !isNavigatingLink(el) && (REJECT_RE.test(l) || !ACCEPT_RE.test(l));
      });
      if (save) {
        deepQuery(
          panel,"input[type=checkbox]:checked:not(:disabled), [role=switch][aria-checked=true]:not([aria-disabled=true]):not([disabled])")
          .forEach(uncheck);
        doClick(save);
        generic.saved = true;
        report("Generic banner", "saved choices with everything off");
        return true;
      }
    }

    if (!generic.hidden && now - generic.firstSeen > HIDE_AFTER_MS) {
      hide(banner);
      unlockScroll();
      generic.hidden = true;
      report("Generic banner", "hidden (no reject option found)");
      return false;
    }
    return !generic.hidden;
  }

  function scan() {
    if (!document.body) return;
    const now = Date.now();
    const roots = collectRoots();
    let ruleActive = false;
    for (const rule of RULES) {
      try {
        if (handleRule(rule, roots, now)) ruleActive = true;
      } catch (e) {
        log("rule error", rule.name, e);
      }
    }
    let genericActive = false;
    if (!ruleActive) {
      try {
        genericActive = handleGeneric(roots, now);
      } catch (e) {
        log("generic error", e);
      }
    }
    // Something is on screen and not resolved yet: look again shortly.
    if (ruleActive || genericActive) setTimeout(schedule, 1000);
  }

  // Throttled scanning: on DOM changes, plus a heartbeat for the first 30 s.
  // After 30 s we only react to added/removed nodes and scan at most every 2 s.
  let timer = null;
  let lastScan = 0;
  let startedAt = 0;
  function schedule() {
    if (timer) return;
    const minGap = Date.now() - startedAt > 30000 ? 2000 : 400;
    const wait = Math.max(100, minGap - (Date.now() - lastScan));
    timer = setTimeout(() => {
      timer = null;
      lastScan = Date.now();
      scan();
    }, wait);
  }

  function start() {
    startedAt = Date.now();
    if (IS_TOP) {
      try {
        chrome.runtime.sendMessage({ type: "rc-page" });
      } catch {}
    }
    const target = document.documentElement || document;
    const observer = new MutationObserver(schedule);
    observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });
    const beat = setInterval(() => {
      schedule();
      if (Date.now() - startedAt > 30000) {
        clearInterval(beat);
        observer.disconnect();
        observer.observe(target, { childList: true, subtree: true });
      }
    }, 1000);
    schedule();
  }

  try {
    chrome.storage.sync.get({ enabled: true, pausedSites: [] }, (s) => {
      if (chrome.runtime.lastError) return start();
      if (!s.enabled || (s.pausedSites || []).includes(topHost())) return;
      start();
    });
  } catch {
    start();
  }
})();
