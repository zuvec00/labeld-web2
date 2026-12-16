import AudiencePage from "@/components/audience/AudiencePage";
import { audienceMetadata } from "@/data/audiences";

export const metadata = audienceMetadata("grow");

export default function GrowPage() {
	return <AudiencePage audience="grow" />;
}
