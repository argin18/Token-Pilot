import { Suspense } from "react";
import type { Metadata } from "next";

import MonthlyCostCalculator from "./monthly-cost-calculator";
import {
  buildShareablePlanMetadata,
  decodeShareablePlan,
} from "../lib/optimization/shareable-plan";

export async function generateMetadata({
  searchParams,
}: PageProps<"/">): Promise<Metadata> {
  const resolved = await searchParams;
  return buildShareablePlanMetadata(resolved.plan);
}

async function SharedPlanLoader({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const resolved = await searchParams;
  const rawPlan = Array.isArray(resolved.plan)
    ? resolved.plan[0]
    : resolved.plan;

  if (!rawPlan || rawPlan.trim().length === 0) {
    return <MonthlyCostCalculator />;
  }

  const decoded = decodeShareablePlan(rawPlan);
  if (!decoded.ok) {
    return <MonthlyCostCalculator initialShareError={decoded.error} />;
  }

  return <MonthlyCostCalculator initialSharedPlan={decoded.plan} />;
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<MonthlyCostCalculator />}>
      <SharedPlanLoader searchParams={searchParams} />
    </Suspense>
  );
}
