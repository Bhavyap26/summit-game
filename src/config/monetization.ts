/**
 * ─────────────────────────────────────────────────────────────
 *  SUMMIT — Central Monetization Config
 *  Every money-related setting lives in this one file.
 * ─────────────────────────────────────────────────────────────
 */

/** Stripe Payment Link for the $4.99 one-time "Unlimited + Ad-Free" upgrade.
 *  Create it at https://dashboard.stripe.com/payment-links (see DEPLOY.md). */
export const STRIPE_PAYMENT_LINK = 'https://buy.stripe.com/test_REPLACE_ME';

/** Displayed price (purely cosmetic — Stripe is the source of truth). */
export const PRO_PRICE_LABEL = '$4.99';

/** Google AdSense publisher ID, e.g. "ca-pub-1234567890123456". */
export const ADSENSE_CLIENT_ID = 'ca-pub-XXXXXXXXXXXXXXXX';

/** Ad unit slot IDs (create "Display ads" units in AdSense). */
export const ADSENSE_SLOT_ID = '0000000000';
/** Optional separate slot for the end-of-game modal (falls back to ADSENSE_SLOT_ID). */
export const ADSENSE_MODAL_SLOT_ID = ADSENSE_SLOT_ID;

/**
 * Codes that unlock Pro. Show one on the Stripe post-payment confirmation
 * page (or redirect buyers to `/?unlock=CODE` to unlock automatically).
 * Comparison is case-insensitive. `SUMMITPRO` is included for local testing —
 * remove or rotate it before you launch.
 *
 * NOTE: This is a static site, so codes are visible in the JS bundle. That is
 * the accepted trade-off for a $0 backend (honor-system, like most indie
 * "tip-jar" unlocks). Rotate codes occasionally if they leak.
 */
export const MASTER_UNLOCK_CODES: string[] = ['SUMMITPRO', 'PEAK-2026', 'THANKYOU-CLIMBER'];

/** Free Endless plays per local day, per mode (Grid Chill + Crux). Refills at midnight; Pro is unlimited. */
export const FREE_TRIAL_PLAYS = 3;

/**
 * Portal build (CrazyGames / Poki): `npm run build:portal` sets VITE_PORTAL=1.
 * Portals forbid external payment links and third-party ad networks, so the
 * portal build hides Stripe + AdSense and unlocks all content.
 */
export const IS_PORTAL_BUILD = import.meta.env.VITE_PORTAL === '1';

/** True when real AdSense IDs have been filled in. */
export const ADS_CONFIGURED = !ADSENSE_CLIENT_ID.includes('XXXX') && !IS_PORTAL_BUILD;

/** True when a real Stripe link has been filled in. */
export const STRIPE_CONFIGURED = !STRIPE_PAYMENT_LINK.includes('REPLACE_ME');

export function isValidUnlockCode(code: string): boolean {
  const c = code.trim().toUpperCase();
  return c.length > 0 && MASTER_UNLOCK_CODES.some((m) => m.toUpperCase() === c);
}
