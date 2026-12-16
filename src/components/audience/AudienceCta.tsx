"use client";

import { useEffect } from "react";
import { track } from "@vercel/analytics";
import { CAMPAIGN, type Audience } from "@/data/audiences";
import { STUDIO_ANDROID_URL, STUDIO_IOS_URL } from "@/lib/appLinks";

type Device = "ios" | "android" | "desktop";
type Destination = "app_store" | "google_play" | "download_section";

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
			const device = detectDevice();
			let destination: Destination;
			if (kind === "ios") destination = "app_store";
			else if (kind === "android") destination = "google_play";
			else if (device === "ios") destination = "app_store";
			else if (device === "android") destination = "google_play";
			else destination = "download_section";

			track("audience_cta", {
				audience,
				button: kind ?? "unknown",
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
			else
				document
					.getElementById("download")
					?.scrollIntoView({ behavior: "smooth", block: "center" });
		};

		root.addEventListener("click", onClick);
		return () => root.removeEventListener("click", onClick);
	}, [audience]);

	return null;
}
