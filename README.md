# Cookie Rejector

A Chrome extension (Manifest V3)

Automatically rejects cookie-consent banners on every site you visit. It never clicks Accept.

## Install (about one minute)

1. Clone or download this repository somewhere permanent. Chrome loads the extension from that folder, so don't delete it afterwards.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (toggle, top right).
4. Click **Load unpacked** and pick the `extension` folder (the one that contains `manifest.json`).
5. Pin it: puzzle-piece icon in the toolbar, then the pin next to **Reject Cookies**.

To update after editing a file, click the circular reload arrow on the extension's card in `chrome://extensions`, then reload the page.

## What it does on each page

In every frame (many banners live in iframes), in this order:

1. **Known platforms**: clicks the real "Reject all" / "Necessary only" button for OneTrust, Cookiebot, Didomi, Quantcast, TrustArc, Usercentrics (including its shadow DOM), Sourcepoint, Google Funding Choices, Osano, CookieYes, Complianz, Klaro, iubenda, Termly, Borlabs, consentmanager, Civic, Cookie Script, Cookie Information, Evidon, DataGrail, HubSpot, Wix, Shopify and several WordPress plugins.
2. **Any other banner**: finds a reject-worded button ("Reject all", "Decline", "Only necessary", "Alle ablehnen", "Tout refuser", "Rechazar"... about 12 languages) inside a box that both mentions cookies/consent and looks like a banner (fixed, sticky or a dialog).
3. **No reject button**: opens "Manage preferences", switches every optional toggle off and clicks "Save my choices".
4. **Still nothing** after 5 seconds: hides the banner and unlocks page scrolling. Nothing is accepted.

Safety rule: before any click, the button's label is checked. Anything reading as accept/agree/allow/OK/got it (in those languages) is refused, even if a CMP selector points at it. Links that would navigate away (such as "Privacy policy") are never clicked.

## Toolbar popup

- Badge = banners handled on the current page.
- Switch it off globally, or pause it on the current site (useful if a site breaks).
- Recent log of what it did and how (rejected, saved with everything off, or hidden).

## Limits worth knowing

- Hiding a banner (step 4) means you never consented, but some sites treat "no answer" differently, and a few paywall-style "accept or pay" walls can't be rejected at all; those just get hidden or stay.
- Brand-new CMP layouts may need a new rule in `rules.js`. To debug, set `DEBUG = true` at the top of `content.js` and watch the page console.
- It can't act on Chrome's own pages (`chrome://`, the Web Store).

## Related projects

If you want broader coverage, [DuckDuckGo autoconsent](https://github.com/duckduckgo/autoconsent) (MPL-2.0) and [Consent-O-Matic](https://github.com/cavi-au/Consent-O-Matic) (MIT) maintain rules for hundreds of consent platforms.

## License

MIT
