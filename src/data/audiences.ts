import type { Metadata } from "next";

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
