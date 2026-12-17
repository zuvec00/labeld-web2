/**
 * Meta Pixel for the audience pages only. It loads on demand, so the rest of the
 * site never downloads it. Ads that send people here can then optimise for the
 * "Lead" event (a tap on a download or sign-up button).
 */
// The dataset's ID is public (it is in the page source of any site that uses it).
// NEXT_PUBLIC_META_PIXEL_ID overrides it, and "off" switches the pixel off.
const RAW = process.env.NEXT_PUBLIC_META_PIXEL_ID || "3229195990805137";
const PIXEL_ID = RAW === "off" ? "" : RAW;

type Fbq = ((...args: unknown[]) => void) & {
	callMethod?: (...args: unknown[]) => void;
	queue: unknown[][];
	loaded: boolean;
	version: string;
	push: unknown;
};

declare global {
	interface Window {
		fbq?: Fbq;
		_fbq?: Fbq;
	}
}

let started = false;

/** Adds Meta's loader once and starts the pixel. Does nothing outside the browser. */
function start(): ((...args: unknown[]) => void) | null {
	if (!PIXEL_ID || typeof window === "undefined") return null;
	if (!started) {
		started = true;
		// Meta's standard loader: calls are queued until its script arrives.
		const fbq = function (...args: unknown[]) {
			if (fbq.callMethod) fbq.callMethod(...args);
			else fbq.queue.push(args);
		} as Fbq;
		if (!window._fbq) window._fbq = fbq;
		fbq.push = fbq;
		fbq.loaded = true;
		fbq.version = "2.0";
		fbq.queue = [];
		window.fbq = fbq;
		const script = document.createElement("script");
		script.async = true;
		script.src = "https://connect.facebook.net/en_US/fbevents.js";
		document.head.appendChild(script);
		fbq("init", PIXEL_ID);
	}
	return window.fbq ?? null;
}

/** One page view for this visit, with the audience page on it. */
export function metaPageView(audience: string): void {
	start()?.("trackCustom", "AudiencePageView", { audience });
	start()?.("track", "PageView");
}

/** A tap on a download or sign-up button: Meta's standard "Lead" event. */
export function metaLead(params: {
	audience: string;
	button?: string;
	destination?: string;
}): void {
	start()?.("track", "Lead", {
		content_name: params.audience,
		content_category: params.destination,
		button: params.button,
	});
}
