import type { Metadata } from "next";
import { STUDIO_ANDROID_URL, STUDIO_IOS_URL } from "@/lib/appLinks";
import { FAQ } from "@/components/audience/generated/faq";

export type Audience = "start" | "grow" | "build";

export const CAMPAIGN = "festive_2026";

type AudienceMeta = {
	title: string;
	description: string;
};

/** Search and link-preview copy for each audience page. */
const META: Record<Audience, AudienceMeta> = {
	start: {
		title: "Start your store, free | Labeld Studio",
		description:
			"Put your products online in a day, take your first orders, and keep every customer from the very first sale. Festive price on Studio Pro for a limited time.",
	},
	grow: {
		title: "You're selling. Now make it steady. | Labeld Studio",
		description:
			"Orders in DMs, payments in screenshots, buyers you can't find again. Studio puts all of it in one place, so every drop runs smoother than the last.",
	},
	build: {
		title: "Run your brand like a business | Labeld Studio",
		description:
			"Your own domain, sales and customer insight, and a team that can help. Studio gives a growing brand tools that keep up.",
	},
};

const SITE = "https://studio.labeld.app";

/** One 1200x630 link-preview image per page (public/images/og/<audience>.jpg). */
const ogImage = (audience: Audience) => `/images/og/${audience}.jpg`;

export function audienceMetadata(audience: Audience): Metadata {
	const { title, description } = META[audience];
	const url = `${SITE}/${audience}`;
	const image = ogImage(audience);
	return {
		metadataBase: new URL(SITE),
		// "absolute" stops the site layout adding "| Labeld Studio" a second time.
		title: { absolute: title },
		description,
		alternates: { canonical: url },
		robots: { index: true, follow: true },
		openGraph: {
			title,
			description,
			type: "website",
			url,
			siteName: "Labeld Studio",
			locale: "en_NG",
			images: [{ url: image, width: 1200, height: 630, alt: title }],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: [image],
		},
	};
}

/**
 * Structured data for search engines: the page itself and the app it points
 * to, plus the questions answered on the page (the same text, generated from
 * the page source). No ratings.
 */
export function audienceJsonLd(audience: Audience) {
	const { title, description } = META[audience];
	const url = `${SITE}/${audience}`;
	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebPage",
				"@id": `${url}#page`,
				url,
				name: title,
				description,
				inLanguage: "en-NG",
				isPartOf: { "@id": `${SITE}/#website` },
				primaryImageOfPage: `${SITE}${ogImage(audience)}`,
				about: { "@id": `${SITE}/#app` },
			},
			{
				"@type": "FAQPage",
				"@id": `${url}#faq`,
				mainEntity: (FAQ[audience] ?? []).map(({ q, a }) => ({
					"@type": "Question",
					name: q,
					acceptedAnswer: { "@type": "Answer", text: a },
				})),
			},
			{
				"@type": "WebSite",
				"@id": `${SITE}/#website`,
				url: SITE,
				name: "Labeld Studio",
				publisher: { "@id": `${SITE}/#org` },
			},
			{
				"@type": "MobileApplication",
				"@id": `${SITE}/#app`,
				name: "Labeld Studio",
				description:
					"The brand-management app for independent brands: a store link, orders, payments, customers and insights in one place.",
				applicationCategory: "BusinessApplication",
				operatingSystem: "iOS, Android",
				installUrl: [STUDIO_IOS_URL, STUDIO_ANDROID_URL],
				publisher: { "@id": `${SITE}/#org` },
			},
			{
				"@type": "Organization",
				"@id": `${SITE}/#org`,
				name: "Labeld",
				url: SITE,
			},
		],
	};
}
