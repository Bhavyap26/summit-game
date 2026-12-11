import { Modal } from './Modal';

export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Privacy Policy">
      <h2 className="font-display text-2xl font-black italic pr-10">Privacy Policy</h2>
      <div className="mt-3 space-y-3 text-sm text-ink/80 leading-relaxed">
        <p><b>Summary:</b> SUMMIT has no accounts and no backend. We don't collect your name, email, or any personal data.</p>
        <p><b>Data stored on your device.</b> Game progress, stats, streaks, settings and Pro status are saved in your browser's <code>localStorage</code>. They never leave your device. Clearing site data erases them.</p>
        <p><b>Anonymous usage counts.</b> SUMMIT may count visits, games started and finished, and shares so we can tell whether the game works. These counts contain no name, ID, IP address or cookie, and are skipped if your browser sends Do-Not-Track or Global Privacy Control. If you arrive through a link from one of our videos, a short link code is remembered in your browser for up to 30 days so we can tell which video helped.</p>
        <p><b>Fonts.</b> The page loads its typefaces from Google Fonts, so Google receives your IP address and browser details when the page loads.</p>
        <p><b>Advertising.</b> Free users see ads served by Google AdSense. Google and its partners may use cookies or similar technologies to serve and measure ads, including personalised ads where permitted. You can manage ad personalisation at <i>adssettings.google.com</i> or opt out at <i>aboutads.info</i>. Pro users see no ads. Where required (EEA/UK), consent is requested through Google's consent message.</p>
        <p><b>Payments.</b> The one-time Pro purchase is processed by Stripe on Stripe's own page. We never see or store your card details.</p>
        <p><b>Sharing.</b> The share and challenge links contain only a puzzle seed, never personal information.</p>
        <p><b>Children.</b> The game is general-audience and not directed at children under 13.</p>
        <p><b>Contact.</b> Questions? Email the address listed on this site's hosting page. This policy may be updated; the current version is always shown here.</p>
      </div>
    </Modal>
  );
}
