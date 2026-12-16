import AudiencePage from "@/components/audience/AudiencePage";
import { audienceMetadata } from "@/data/audiences";

export const metadata = audienceMetadata("start");

export default function StartPage() {
	return <AudiencePage audience="start" />;
}
