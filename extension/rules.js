// Rules for known consent-management platforms (CMPs).
//
// Each rule:
//   detect    selectors; the rule is active while one of them is visible
//   reject    selectors for "Reject all" / "Necessary only" buttons, tried in order
//             (also covers buttons that only appear inside the settings panel)
//   settings  optional: button that opens the preferences panel (used only if no reject button)
//   save      optional: { toggles, button } - uncheck the toggles, then click "Save my choices"
//   hide      selectors to hide as the last resort if nothing above worked
//   textReject optional: also look for reject-worded buttons inside the detected container
//
// Every click still passes the safety check in content.js, so a selector that
// accidentally points at an "Accept" button is refused.

self.RC_RULES = [
  {
    name: "OneTrust",
    detect: ["#onetrust-banner-sdk", "#onetrust-pc-sdk", "#onetrust-consent-sdk .otFlat", "#onetrust-consent-sdk"],
    reject: ["#onetrust-reject-all-handler", ".ot-pc-refuse-all-handler", "#onetrust-pc-sdk .ot-pc-refuse-all-handler"],
    settings: ["#onetrust-pc-btn-handler", ".ot-sdk-show-settings"],
    save: {
      toggles: ["#onetrust-pc-sdk input[type=checkbox]:checked:not(:disabled)"],
      button: [".save-preference-btn-handler", "#onetrust-pc-sdk .ot-pc-footer button.save-preference-btn-handler"]
    },
    hide: ["#onetrust-consent-sdk", ".onetrust-pc-dark-filter"],
    textReject: true
  },
  {
    name: "Cookiebot",
    detect: ["#CybotCookiebotDialog", "#CookiebotWidget"],
    reject: [
      "#CybotCookiebotDialogBodyButtonDecline",
      "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
      "#CybotCookiebotDialogBodyButtonDeclineAll",
      "#CybotCookiebotDialog [data-cookiebanner=decline]"
    ],
    save: {
      toggles: ["#CybotCookiebotDialog input[type=checkbox]:checked:not(:disabled)"],
      button: ["#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowallSelection", "#CybotCookiebotDialogBodyButtonAcceptSelected"]
    },
    saveWithoutSettings: true,
    hide: ["#CybotCookiebotDialog", "#CybotCookiebotDialogBodyUnderlay"],
    textReject: true
  },
  {
    name: "Didomi",
    detect: ["#didomi-popup", "#didomi-notice", ".didomi-popup-container", "#didomi-host .didomi-notice-banner"],
    reject: [
      "#didomi-notice-disagree-button",
      ".didomi-continue-without-agreeing",
      "#didomi-popup button[aria-label*='Disagree' i]",
      ".didomi-consent-popup-actions .didomi-button-standard:not(.didomi-button-highlight)"
    ],
    settings: ["#didomi-notice-learn-more-button"],
    hide: ["#didomi-host", ".didomi-popup-backdrop"],
    textReject: true
  },
  {
    name: "Quantcast Choice",
    detect: [".qc-cmp2-container", "#qc-cmp2-ui", ".qc-cmp2-summary-buttons"],
    reject: [".qc-cmp2-summary-buttons button[mode=secondary][aria-label*='Reject' i]", ".qc-cmp2-summary-buttons button[aria-label*='Disagree' i]"],
    settings: [".qc-cmp2-summary-buttons button[mode=secondary]"],
    save: {
      toggles: ["#qc-cmp2-ui [role=switch][aria-checked=true]:not([disabled])"],
      button: [".qc-cmp2-footer button[mode=primary]"]
    },
    hide: [".qc-cmp2-container", "#qc-cmp2-container"],
    textReject: true
  },
  {
    name: "TrustArc",
    detect: ["#truste-consent-track", "#truste-consent-content", ".truste_box_overlay", "#consent_blackbar", ".pdynamicbutton"],
    reject: ["#truste-consent-required", ".pdynamicbutton .rejectAll", "a.rejectAll", "#truste-consent-button-reject"],
    settings: ["#truste-show-consent"],
    hide: ["#truste-consent-track", "#consent_blackbar", ".truste_box_overlay", ".truste_overlay"],
    textReject: true
  },
  {
    name: "Usercentrics",
    detect: ["#usercentrics-root", "#usercentrics-cmp-ui", "[data-testid=uc-banner-content]", "#uc-center-container"],
    reject: [
      "button[data-testid=uc-deny-all-button]",
      "#usercentrics-cmp-ui button#deny",
      "button#deny.uc-deny-button",
      "button.uc-deny-button",
      "[data-action-type=deny]"
    ],
    settings: ["button[data-testid=uc-more-button]", "button#more"],
    hide: ["#usercentrics-root", "#usercentrics-cmp-ui"],
    textReject: true
  },
  {
    name: "Sourcepoint",
    detect: ["[class*=sp_choice_type]", "div[id^=sp_message_container]"],
    reject: ["button.sp_choice_type_REJECT_ALL", "button.sp_choice_type_13", "button[title='Reject All' i]", "button[title='Reject all' i]"],
    settings: ["button.sp_choice_type_12"],
    hide: ["div[id^=sp_message_container]"],
    textReject: true
  },
  {
    name: "Google Funding Choices",
    detect: [".fc-consent-root", ".fc-dialog-container"],
    reject: [".fc-cta-do-not-consent", "button.fc-data-preferences-dialog .fc-cta-do-not-consent"],
    settings: [".fc-cta-manage-options"],
    save: {
      toggles: [".fc-preference-consent input[type=checkbox]:checked", ".fc-preference-legitimate-interest input[type=checkbox]:checked"],
      button: [".fc-confirm-choices"]
    },
    hide: [".fc-consent-root"],
    textReject: true
  },
  {
    name: "Osano",
    detect: [".osano-cm-dialog", ".osano-cm-window"],
    reject: [".osano-cm-denyAll", ".osano-cm-deny", ".osano-cm-button--type_deny"],
    hide: [".osano-cm-dialog", ".osano-cm-window__dialog"]
  },
  {
    name: "CookieYes",
    detect: [".cky-consent-container", ".cky-consent-bar"],
    reject: [".cky-btn-reject", "[data-cky-tag=reject-button]"],
    hide: [".cky-consent-container", ".cky-overlay"]
  },
  {
    name: "Complianz",
    detect: [".cmplz-cookiebanner", "#cmplz-cookiebanner-container"],
    reject: [".cmplz-cookiebanner .cmplz-deny", ".cmplz-deny"],
    hide: [".cmplz-cookiebanner", "#cmplz-cookiebanner-container"]
  },
  {
    name: "Klaro",
    detect: [".klaro .cookie-notice", ".klaro .cookie-modal", "#klaro"],
    reject: [".klaro .cm-btn-decline", ".klaro .cn-decline", ".klaro .cm-btn-danger"],
    hide: [".klaro .cookie-notice", ".klaro .cookie-modal"]
  },
  {
    name: "Iubenda",
    detect: ["#iubenda-cs-banner"],
    reject: [".iubenda-cs-reject-btn", "#iubenda-cs-banner .iubenda-cs-reject-btn"],
    hide: ["#iubenda-cs-banner"]
  },
  {
    name: "Termly",
    detect: ["[data-tid=banner-decline]", "#termly-code-snippet-support [class*=termly-styles-root]"],
    reject: ["[data-tid=banner-decline]"],
    hide: ["#termly-code-snippet-support"]
  },
  {
    name: "Borlabs Cookie",
    detect: ["#BorlabsCookieBox", "._brlbs-box", "#BorlabsCookieBoxWrap"],
    reject: ["[data-cookie-refuse]", "._brlbs-refuse-btn a", "a._brlbs-refuse", "[data-borlabs-cookie-actions=reject]"],
    hide: ["#BorlabsCookieBox", "#BorlabsCookieBoxWrap"]
  },
  {
    name: "Cookie Notice (WP)",
    detect: ["#cookie-notice", "#cn-notice-buttons"],
    reject: ["#cn-refuse-cookie"],
    hide: ["#cookie-notice"]
  },
  {
    name: "CookieLawInfo (WP)",
    detect: ["#cookie-law-info-bar", "#cliSettingsPopup"],
    reject: ["#cookie_action_close_header_reject", ".cli_action_button[data-cli_action=reject]", "#wt-cli-reject-btn"],
    hide: ["#cookie-law-info-bar", ".cli-modal-backdrop"]
  },
  {
    name: "GDPR Cookie Compliance (Moove)",
    detect: ["#moove_gdpr_cookie_info_bar"],
    reject: [".moove-gdpr-infobar-reject-btn"],
    hide: ["#moove_gdpr_cookie_info_bar"]
  },
  {
    name: "Axeptio",
    detect: ["#axeptio_overlay", ".axeptio_widget"],
    reject: ["#axeptio_btn_dismiss"],
    hide: ["#axeptio_overlay"]
  },
  {
    name: "consentmanager.net",
    detect: ["#cmpbox", "#cmpwrapper", ".cmpboxinner"],
    reject: [".cmpboxbtnno", "#cmpwelcomebtnno a", "a.cmpboxbtnno", "#cmpbntnotxt"],
    hide: ["#cmpbox", "#cmpbox2", "#cmpwrapper"]
  },
  {
    name: "Civic Cookie Control",
    detect: ["#ccc", "#ccc-module", "#ccc-notify"],
    reject: ["#ccc-reject-settings", "#ccc-notify-reject", "#ccc-reject"],
    hide: ["#ccc"]
  },
  {
    name: "Cookie Script",
    detect: ["#cookiescript_injected"],
    reject: ["#cookiescript_reject"],
    hide: ["#cookiescript_injected", "#cookiescript_injected_wrapper"]
  },
  {
    name: "Cookie Information",
    detect: ["#coiOverlay", "#cookie-information-template-wrapper", ".coi-banner__wrapper"],
    reject: ["#declineButton", ".coi-banner__decline", "#coiBannerDecline"],
    hide: ["#coiOverlay", "#cookie-information-template-wrapper"]
  },
  {
    name: "Evidon",
    detect: ["#_evidon_banner", "#_evidon-barrier-wrapper"],
    reject: ["#_evidon-decline-button", "#_evidon-reject-button"],
    hide: ["#_evidon_banner", "#_evidon-barrier-wrapper", "#evidon-prefdiag-overlay"]
  },
  {
    name: "HubSpot",
    detect: ["#hs-eu-cookie-confirmation"],
    reject: ["#hs-eu-decline-button"],
    hide: ["#hs-eu-cookie-confirmation"]
  },
  {
    name: "Wix",
    detect: ["[data-hook=consent-banner-root]"],
    reject: ["[data-hook=consent-banner-decline-button]"],
    hide: ["[data-hook=consent-banner-root]"]
  },
  {
    name: "DataGrail",
    detect: ["aside.dg-consent-banner", ".dg-consent-banner"],
    reject: ["button.dg-button.reject_all", "button.reject_all"],
    settings: ["button.dg-button.open_layer"],
    hide: ["aside.dg-consent-banner"],
    textReject: true
  },
  {
    name: "Shopify",
    detect: ["#shopify-pc__banner"],
    reject: ["#shopify-pc__banner__btn-decline"],
    hide: ["#shopify-pc__banner"]
  }
];

// Shadow-DOM hosts some CMPs render into. Content.js also checks direct body children.
self.RC_SHADOW_HOSTS = ["#usercentrics-root", "#usercentrics-cmp-ui", "#cmpwrapper", "#didomi-host", "aside", "[id*=consent i]", "[id*=cookie i]"];
