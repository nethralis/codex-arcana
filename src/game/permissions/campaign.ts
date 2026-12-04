import type { ActivityVisibility, CampaignRole, RollVisibility } from "@/types/database";

export interface CampaignActorContext {
  userId: string | null;
  campaignOwnerId: string;
  role: CampaignRole | null;
}

export function isAuthenticated(ctx: Pick<CampaignActorContext, "userId">): boolean {
  return Boolean(ctx.userId);
}

export function isCampaignMember(ctx: CampaignActorContext): boolean {
  return Boolean(ctx.userId && ctx.role !== null);
}

export function isDungeonMaster(ctx: CampaignActorContext): boolean {
  return Boolean(ctx.userId && ctx.role === "dm");
}

export function isCampaignOwner(ctx: CampaignActorContext): boolean {
  return Boolean(ctx.userId && ctx.userId === ctx.campaignOwnerId);
}

export function canEditCampaign(ctx: CampaignActorContext): boolean {
  return isDungeonMaster(ctx);
}

export function canDeleteCampaign(ctx: CampaignActorContext): boolean {
  return isCampaignOwner(ctx);
}

export function canViewDmSecret(ctx: CampaignActorContext): boolean {
  return isDungeonMaster(ctx);
}

export function canManageEncounters(ctx: CampaignActorContext): boolean {
  return isDungeonMaster(ctx);
}

export function canViewActivity(ctx: CampaignActorContext, visibility: ActivityVisibility): boolean {
  if (!isCampaignMember(ctx)) return false;
  if (visibility === "party") return true;
  return isDungeonMaster(ctx);
}

export function canViewRoll(
  ctx: CampaignActorContext,
  rollOwnerId: string,
  visibility: RollVisibility,
): boolean {
  if (!ctx.userId) return false;
  if (ctx.userId === rollOwnerId) return true;
  if (!isCampaignMember(ctx)) return false;
  if (visibility === "public") return true;
  if (visibility === "dm") return isDungeonMaster(ctx);
  return false;
}

export function canEditCharacter(userId: string | null, characterOwnerId: string): boolean {
  return Boolean(userId && userId === characterOwnerId);
}

export function canDemoteOrRemoveMember(
  ctx: CampaignActorContext,
  targetUserId: string,
  targetRole: CampaignRole,
  totalDmCount: number,
): { allowed: boolean; reason?: string } {
  const isSelf = ctx.userId === targetUserId;
  if (!isDungeonMaster(ctx) && !isSelf) {
    return { allowed: false, reason: "Only a Dungeon Master can manage other party members." };
  }
  if (targetRole === "dm" && totalDmCount <= 1) {
    return { allowed: false, reason: "A campaign must keep at least one Dungeon Master." };
  }
  return { allowed: true };
}
