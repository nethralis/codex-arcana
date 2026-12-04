import type { Metadata } from "next";
import { getCampaignDetailData } from "@/lib/data/campaign-data";
import { CampaignDetailClient } from "./campaign-detail-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getCampaignDetailData(id);
  return { title: data.campaign.name };
}

export default async function CampaignDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const data = await getCampaignDetailData(id);
  return <CampaignDetailClient data={data} initialTab={query.tab} />;
}
