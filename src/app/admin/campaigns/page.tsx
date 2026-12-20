import { db } from "@/lib/db";
import { CampaignsManager } from "@/components/admin/CampaignsManager";

export default async function AdminCampaignsPage() {
  const campaigns = await db.campaignBanner.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  const serialized = campaigns.map((c) => ({
    ...c,
    startsAt: c.startsAt ? c.startsAt.toISOString() : null,
    endsAt: c.endsAt ? c.endsAt.toISOString() : null,
  }));

  return <CampaignsManager initialCampaigns={serialized} />;
}
