// Visitor analytics: PostHog records page views, session replays (inputs
// masked by default) and the visitor's location, device and referrer.
// The key comes from Vercel (NEXT_PUBLIC_POSTHOG_KEY); without it nothing loads.
import posthog from 'posthog-js';

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key) {
  try {
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
      defaults: '2025-05-24',
      person_profiles: 'always',
      loaded: (ph) => {
        // One "pace_visit" per browser session, used for the Slack alert.
        const session = ph.get_session_id();
        try {
          if (sessionStorage.getItem('pace_visit') === session) return;
          sessionStorage.setItem('pace_visit', session);
        } catch {}
        ph.capture('pace_visit');
      },
    });
  } catch {}
}
