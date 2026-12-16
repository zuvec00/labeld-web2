"use client";

import { useEffect } from "react";
import { track } from "@vercel/analytics";
import { CAMPAIGN, type Audience } from "@/data/audiences";
import { STUDIO_ANDROID_URL, STUDIO_IOS_URL } from "@/lib/appLinks";

type Device = "ios" | "android" | "desktop";
type Destination =
	| "app_store"
	| "google_play"
	| "web_signup"
	| "whatsapp"
	| "email";

/** Laptops and desktops sign up on the web; phones go to the stores. */
const WEB_SIGNUP_URL = "/login?auth=signup";

const UTM_KEYS = [
	"utm_source",
	"utm_medium",
	"utm_campaign",
	"utm_content",
	"utm_term",
] as const;

function detectDevice(): Device {
	const ua = navigator.userAgent;
	// iPadOS reports itself as a Mac, so check for a touch screen too.
	const isIpad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
	if (/iPhone|iPad|iPod/.test(ua) || isIpad) return "ios";
	if (/Android/i.test(ua)) return "android";
	return "desktop";
}

/** Ad tags from the visitor's link, with sensible defaults when there are none. */
function campaignTags(audience: Audience): URLSearchParams {
	const from = new URLSearchParams(window.location.search);
	const tags = new URLSearchParams();
	for (const key of UTM_KEYS) {
		const value = from.get(key);
		if (value) tags.set(key, value);
	}
	if (!tags.has("utm_source")) tags.set("utm_source", "studio_web");
	if (!tags.has("utm_medium")) tags.set("utm_medium", "audience_page");
	if (!tags.has("utm_campaign")) tags.set("utm_campaign", CAMPAIGN);
	if (!tags.has("utm_content")) tags.set("utm_content", audience);
	return tags;
}

/** Google Play passes the ad tags to the app through `referrer`. */
function androidUrl(audience: Audience): string {
	const referrer = encodeURIComponent(campaignTags(audience).toString());
	return `${STUDIO_ANDROID_URL}&referrer=${referrer}`;
}

/**
 * Wires up the page's buttons and store badges. People get the app from the
 * stores, never by signing up on the web. Without JavaScript the badges link to
 * the stores and the main button jumps down to them. With it, the main button
 * opens the right store on a phone and scrolls to the badges on a computer,
 * and every tap is counted.
 */
export default function AudienceCta({ audience }: { audience: Audience }) {
	useEffect(() => {
		const root = document.querySelector<HTMLElement>(
			`[data-audience="${audience}"]`,
		);
		if (!root) return;

		// Let "open in new tab" on the Google Play badge carry the ad tags too.
		root
			.querySelectorAll<HTMLAnchorElement>('a[data-cta="android"]')
			.forEach((a) => {
				a.href = androidUrl(audience);
			});

		const onClick = (event: MouseEvent) => {
			const link = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>(
				"a[data-cta]",
			);
			if (!link || !root.contains(link)) return;

			const kind = link.dataset.cta;

			// Talk-to-us links just open WhatsApp or the mail app. We only count them.
			if (kind === "whatsapp" || kind === "email") {
				track("audience_cta", { audience, button: kind, destination: kind });
				return;
			}

			const device = detectDevice();
			let destination: Destination;
			if (kind === "ios") destination = "app_store";
			else if (kind === "android") destination = "google_play";
			else if (device === "ios") destination = "app_store";
			else if (device === "android") destination = "google_play";
			else destination = "web_signup";

			track("audience_cta", {
				audience,
				button: kind ?? "unknown",
				position: link.dataset.pos ?? "page",
				destination,
			});

			// The badges already link to the right store, so let them be.
			// Only the main button needs a device-aware destination.
			const plainClick =
				event.button === 0 &&
				!event.metaKey &&
				!event.ctrlKey &&
				!event.shiftKey &&
				!event.altKey;
			if (kind !== "main" || !plainClick) return;

			event.preventDefault();
			if (destination === "app_store") window.location.assign(STUDIO_IOS_URL);
			else if (destination === "google_play")
				window.location.assign(androidUrl(audience));
			else window.location.assign(WEB_SIGNUP_URL);
		};

		root.addEventListener("click", onClick);

		// Phones: a slim download bar slides up once the hero button has scrolled
		// away, and tucks away again when the store badges are on screen.
		const bar = root.querySelector<HTMLElement>(".sb");
		const heroButton = root.querySelector<HTMLElement>(
			'a[data-cta="main"]:not(.sbtn)',
		);
		const badges = root.querySelector<HTMLElement>("#download");
		let observers: IntersectionObserver[] = [];
		if (bar && heroButton && badges && "IntersectionObserver" in window) {
			let pastHero = false;
			let atBadges = false;
			const update = () => bar.classList.toggle("on", pastHero && !atBadges);
			const heroObserver = new IntersectionObserver(([entry]) => {
				pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
				update();
			});
			const badgeObserver = new IntersectionObserver(([entry]) => {
				// Stay hidden on the badges and for the rest of the page below them.
				atBadges = entry.isIntersecting || entry.boundingClientRect.top < 0;
				update();
			});
			heroObserver.observe(heroButton);
			badgeObserver.observe(badges);
			observers = [heroObserver, badgeObserver];
		}

		// Hero numbers count up once, the first time they scroll into view.
		// Armed here (not in the HTML) so they show the real figures without JavaScript.
		const strip = root.querySelector<HTMLElement>(".pf");
		let statObserver: IntersectionObserver | undefined;
		if (
			strip &&
			"IntersectionObserver" in window &&
			!window.matchMedia("(prefers-reduced-motion: reduce)").matches
		) {
			strip.classList.add("cu");
			statObserver = new IntersectionObserver(
				([entry]) => {
					if (!entry.isIntersecting) return;
					strip.classList.add("go");
					statObserver?.disconnect();
				},
				{ threshold: 0.6 },
			);
			statObserver.observe(strip);
		}

		// Demo video: plays only while it is on screen, and not at all for people
		// who ask their device for less motion (they see the finished store).
		const videos = Array.from(root.querySelectorAll<HTMLVideoElement>("video"));
		let videoObserver: IntersectionObserver | undefined;
		if (videos.length) {
			const reduceMotion = window.matchMedia(
				"(prefers-reduced-motion: reduce)",
			).matches;
			if (reduceMotion || !("IntersectionObserver" in window)) {
				videos.forEach((v) => {
					v.removeAttribute("autoplay");
					v.pause();
					const showEnd = () => {
						v.currentTime = Math.max(0, v.duration - 0.5);
					};
					if (v.readyState >= 1) showEnd();
					else v.addEventListener("loadedmetadata", showEnd, { once: true });
				});
			} else {
				videoObserver = new IntersectionObserver(
					(entries) => {
						entries.forEach((entry) => {
							const v = entry.target as HTMLVideoElement;
							if (entry.isIntersecting) void v.play().catch(() => {});
							else v.pause();
						});
					},
					{ threshold: 0.35 },
				);
				videos.forEach((v) => videoObserver?.observe(v));
			}
		}

		return () => {
			root.removeEventListener("click", onClick);
			observers.forEach((o) => o.disconnect());
			videoObserver?.disconnect();
			statObserver?.disconnect();
		};
	}, [audience]);

	return null;
}
