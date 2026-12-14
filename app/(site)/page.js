import { getNetwork } from "@/lib/network";
import { Hero } from "@/components/home/hero";
import { RouteSection } from "@/components/home/route-section";
import { CoachSection } from "@/components/home/coach-section";
import { FaresSection } from "@/components/home/fares-section";
import { StepsSection } from "@/components/home/steps-section";
import { CloseSection } from "@/components/home/close-section";

// Stops, timings, fares and coaches come from the live network (database), so render per request.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const net = await getNetwork();
  return (
    <>
      <Hero net={net} />
      <RouteSection net={net} />
      <CoachSection net={net} />
      <FaresSection net={net} />
      <StepsSection net={net} />
      <CloseSection net={net} />
    </>
  );
}
