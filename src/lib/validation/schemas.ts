import { z } from "zod";
import { isValidDiceNotation } from "@/game/dice";
import { RULESET_IDS } from "@/game/rulesets";

const normalizedEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const loginSchema = z.object({
  email: normalizedEmail,
  password: z.string().min(8, "Password must be at least 8 characters"),
  next: z.string().optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters")
      .max(60, "Display name must be 60 characters or fewer"),
    email: normalizedEmail,
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password is too long"),
    confirmPassword: z.string(),
    preferredRulesetId: z.enum(RULESET_IDS as [string, ...string[]]),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: normalizedEmail,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password is too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(60, "Display name must be 60 characters or fewer"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (v) => v === "" || /^[a-z0-9_]{3,24}$/.test(v),
      "Handle must be 3–24 lowercase letters, digits, or underscores",
    ),
  bio: z.string().trim().max(500, "Bio must be 500 characters or fewer"),
  preferredRulesetId: z.enum(RULESET_IDS as [string, ...string[]]),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const createCampaignSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Campaign name must be at least 2 characters")
    .max(120, "Campaign name must be 120 characters or fewer"),
  setting: z.string().trim().max(120, "Setting must be 120 characters or fewer").optional(),
  description: z.string().trim().max(4000, "Description is too long").optional(),
  rulesetId: z.enum(RULESET_IDS as [string, ...string[]]),
  difficulty: z.enum(["casual", "standard", "hard", "deadly"]),
});
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export const joinCampaignSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .transform((val) => val.replace(/[^A-Z0-9]/g, ""))
    .refine((val) => /^[A-Z2-9]{8}$/.test(val), "Invitation code must be 8 characters (letters A–Z and digits 2–9)"),
});
export type JoinCampaignInput = z.infer<typeof joinCampaignSchema>;

export const rollDiceActionSchema = z.object({
  expression: z
    .string()
    .trim()
    .min(1, "Enter a dice expression")
    .max(200, "Expression is too long")
    .refine((val) => isValidDiceNotation(val), "Invalid dice notation (try 1d20+5 or 2d6+3)"),
  mode: z.enum(["normal", "advantage", "disadvantage"]),
  visibility: z.enum(["private", "public", "dm"]),
  label: z.string().trim().max(80).optional(),
  campaignId: z.uuid().nullable().optional(),
  characterId: z.uuid().nullable().optional(),
});
export type RollDiceActionInput = z.infer<typeof rollDiceActionSchema>;
