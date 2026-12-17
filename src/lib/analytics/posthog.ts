import type { PostHog } from "posthog-js";

/**
 * PostHog for the audience pages only. It loads on demand, so the rest of the
 * site never downloads it, and it only runs where a project key is set.
 */
// The Labeld project's public client key. It is meant to be visible in the browser,
// so it is safe here; NEXT_PUBLIC_POSTHOG_KEY overrides it (for example to point a
// preview deploy at a separate project).
const KEY =
	process.env.NEXT_PUBLIC_POSTHOG_KEY ||
	"phc_vHmz8Mrixv7eWtESX9D3PD2e9XAoABQ9k6dro3ikgWf7";
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const REPLAY_OFF = process.env.NEXT_PUBLIC_POSTHOG_REPLAY === "off";

let loading: Promise<PostHog | null> | null = null;

export function loadPostHog(): Promise<PostHog | null> {
	if (!KEY || typeof window === "undefined") return Promise.resolve(null);
	if (loading) return loading;
	loading = import("posthog-js")
		.then(({ default: posthog }) => {
			posthog.init(KEY, {
				api_host: HOST,
				// We send the page view ourselves, with the page's audience on it.
				capture_pageview: false,
				capture_pageleave: true,
				autocapture: false,
				capture_heatmaps: true,
				// Anonymous visitors only: no profiles for people who never sign in.
				person_profiles: "identified_only",
				respect_dnt: true,
				// Replay is switched on below, and always hides what people type.
				disable_session_recording: true,
				session_recording: {
					maskAllInputs: true,
					maskTextSelector: "[data-ph-mask]",
				},
			});
			return posthog;
		})
		.catch(() => null);
	return loading;
}

/** Starts recording this visit. Skipped when NEXT_PUBLIC_POSTHOG_REPLAY is "off". */
export function startReplay(): void {
	if (REPLAY_OFF) return;
	void loadPostHog().then((ph) => ph?.startSessionRecording());
}

export function capture(
	event: string,
	properties?: Record<string, string | number | boolean | null | undefined>,
): void {
	void loadPostHog().then((ph) => ph?.capture(event, properties));
}

/** Tags every later event with the page's audience, so charts can split by it. */
export function setAudience(audience: string): void {
	void loadPostHog().then((ph) => ph?.register({ audience }));
}
