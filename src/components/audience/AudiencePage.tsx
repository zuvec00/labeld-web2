import "./audience.css";
import { audienceJsonLd, type Audience } from "@/data/audiences";
import AudienceCta from "./AudienceCta";
import { buildHtml } from "./generated/build";
import { growHtml } from "./generated/grow";
import { startHtml } from "./generated/start";

// The markup is the approved design, generated at build time from our own
// source files (never from user input). See generated/*.ts.
const HTML: Record<Audience, string> = {
	start: startHtml,
	grow: growHtml,
	build: buildHtml,
};

/**
 * Landing page for one audience of the festive campaign. The theme follows
 * the visitor's light/dark setting ("t-auto").
 */
export default function AudiencePage({ audience }: { audience: Audience }) {
	return (
		<div className="pg t-auto" data-audience={audience}>
			<div dangerouslySetInnerHTML={{ __html: HTML[audience] }} />
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					// "<" is escaped so the data can never close the script tag.
					__html: JSON.stringify(audienceJsonLd(audience)).replace(
						/</g,
						"\\u003c",
					),
				}}
			/>
			<AudienceCta audience={audience} />
		</div>
	);
}
