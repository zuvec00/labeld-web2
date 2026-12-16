import AudiencePage from "@/components/audience/AudiencePage";
import { audienceMetadata } from "@/data/audiences";

export const metadata = audienceMetadata("build");

export default function BuildPage() {
	return <AudiencePage audience="build" />;
}
