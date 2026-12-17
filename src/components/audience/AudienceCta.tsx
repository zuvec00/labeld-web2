"use client";

import { useEffect } from "react";
import { track as vercelTrack } from "@vercel/analytics";
import { capture, setAudience, startReplay } from "@/lib/analytics/posthog";
import { metaLead, metaPageView } from "@/lib/analytics/meta";
import { xLead, xPageView } from "@/lib/analytics/x";
import { CAMPAIGN, type Audience } from "@/data/audiences";
import { STUDIO_ANDROID_URL, STUDIO_IOS_URL } from "@/lib/appLinks";

type Props = Record<string, string | number | boolean | null | undefined>;

/**
 * Events that should count once per page load. React can set the page up twice
 * (for example when it re-mounts it), which would otherwise double every count.
 */
const COUNT_ONCE = new Set([
	"audience_scroll",
	"audience_section_view",
	"audience_categories_swipe",
	"audience_sticky_bar_shown",
	"audience_video_view",
]);
const alreadySent = new Set<string>();

/** True the first time it sees this key on this page load, false after that. */
function firstTime(key: string): boolean {
	if (alreadySent.has(key)) return false;
	alreadySent.add(key);
	return true;
}

/** Counts an event in Vercel Analytics and in PostHog. */
function track(event: string, props: Props): void {
	if (COUNT_ONCE.has(event) && !firstTime(event + JSON.stringify(props))) return;
	vercelTrack(event, props as Record<string, string | number | boolean | null>);
	capture(event, props);
}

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

		// What this visit is: PostHog reads the ad tags (utm_*) and the referrer from the link.
		setAudience(audience);
		if (firstTime("pageview:" + audience)) {
			capture("$pageview", { audience, device: detectDevice() });
			metaPageView(audience);
			xPageView();
		}
		startReplay();

		// How far down the page people get, and which sections they actually see.
		const cleanups: Array<() => void> = [];
		const depthSeen = new Set<number>();
		const onScroll = () => {
			const total = document.documentElement.scrollHeight - window.innerHeight;
			if (total <= 0) return;
			const pct = (window.scrollY / total) * 100;
			for (const mark of [25, 50, 75, 100]) {
				if (pct >= mark - 1 && !depthSeen.has(mark)) {
					depthSeen.add(mark);
					track("audience_scroll", { audience, depth: mark });
				}
			}
		};
		window.addEventListener("scroll", onScroll, { passive: true });
		cleanups.push(() => window.removeEventListener("scroll", onScroll));

		if ("IntersectionObserver" in window) {
			const sections = Array.from(root.querySelectorAll<HTMLElement>("section"));
			const sectionObserver = new IntersectionObserver(
				(entries) => {
					entries.forEach((entry) => {
						if (!entry.isIntersecting) return;
						const el = entry.target as HTMLElement;
						sectionObserver.unobserve(el);
						const label =
							el.getAttribute("aria-label") ||
							el.querySelector("h1,h2")?.textContent ||
							"";
						track("audience_section_view", {
							audience,
							position: sections.indexOf(el) + 1,
							section: label.trim().slice(0, 60),
						});
					});
				},
				{ threshold: 0.35 },
			);
			sections.forEach((s) => sectionObserver.observe(s));
			cleanups.push(() => sectionObserver.disconnect());
		}

		// FAQ questions people open (the toggle event does not bubble, so listen while it travels down).
		const onFaq = (event: Event) => {
			const d = event.target;
			if (!(d instanceof HTMLDetailsElement) || !d.open) return;
			const q = d.querySelector("summary")?.textContent?.trim().slice(0, 80);
			track("audience_faq_open", { audience, question: q });
		};
		root.addEventListener("toggle", onFaq, true);
		cleanups.push(() => root.removeEventListener("toggle", onFaq, true));

		// Someone swiping through the categories row (counted once).
		const cats = root.querySelector<HTMLElement>(".ctg");
		if (cats) {
			const onCats = () => {
				track("audience_categories_swipe", { audience });
				cats.removeEventListener("scroll", onCats);
			};
			cats.addEventListener("scroll", onCats, { passive: true });
			cleanups.push(() => cats.removeEventListener("scroll", onCats));
		}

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
			// Download or sign-up taps are what ads optimise for.
			metaLead({ audience, button: kind ?? "unknown", destination });
			xLead();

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
			let barCounted = false;
			const update = () => {
				const show = pastHero && !atBadges;
				bar.classList.toggle("on", show);
				if (show && !barCounted) {
					barCounted = true;
					track("audience_sticky_bar_shown", { audience });
				}
			};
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
				videos.forEach((v) => {
					videoObserver?.observe(v);
					v.addEventListener(
						"playing",
						() => track("audience_video_view", { audience }),
						{ once: true },
					);
				});
			}
		}

		return () => {
			root.removeEventListener("click", onClick);
			observers.forEach((o) => o.disconnect());
			videoObserver?.disconnect();
			statObserver?.disconnect();
			cleanups.forEach((fn) => fn());
		};
	}, [audience]);

	return null;
}
