/**
 * X (Twitter) pixel for the audience pages only. It loads on demand, so the rest
 * of the site never downloads it. Ads that send people here can optimise for the
 * "Lead" event (a tap on a download or sign-up button).
 */
// Both IDs are public: they are in the page source of any site that uses the pixel.
// NEXT_PUBLIC_X_PIXEL_ID overrides the pixel, and "off" switches it off.
const RAW = process.env.NEXT_PUBLIC_X_PIXEL_ID || "rnsmy";
const PIXEL_ID = RAW === "off" ? "" : RAW;
// The "Lead" custom event in X Ads Manager, under Events manager.
const LEAD_EVENT_ID = process.env.NEXT_PUBLIC_X_LEAD_EVENT_ID || "tw-rnsmy-rnsmz";

type Twq = ((...args: unknown[]) => void) & {
	exe?: (...args: unknown[]) => void;
	queue: unknown[][];
	version: string;
};

declare global {
	interface Window {
		twq?: Twq;
	}
}

let started = false;

/** Adds X's loader once and starts the pixel. Does nothing outside the browser. */
function start(): ((...args: unknown[]) => void) | null {
	if (!PIXEL_ID || typeof window === "undefined") return null;
	if (!started) {
		started = true;
		// X's standard loader: calls are queued until its script arrives.
		const twq = function (...args: unknown[]) {
			if (twq.exe) twq.exe(...args);
			else twq.queue.push(args);
		} as Twq;
		twq.version = "1.1";
		twq.queue = [];
		window.twq = twq;
		const script = document.createElement("script");
		script.async = true;
		script.src = "https://static.ads-twitter.com/uwt.js";
		document.head.appendChild(script);
		// "config" also records the page view.
		twq("config", PIXEL_ID);
	}
	return window.twq ?? null;
}

/** Starts the pixel for this visit, which records one page view. */
export function xPageView(): void {
	start();
}

/** A tap on a download or sign-up button: the "Lead" event. */
export function xLead(): void {
	start()?.("event", LEAD_EVENT_ID, {});
}
