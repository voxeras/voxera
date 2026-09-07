import { z } from "zod";

export const onboardingStepEnum = z.number().int().min(1).max(5);

export const updateOnboardingStepSchema = z.object({
  step: onboardingStepEnum.optional(),
  role: z.enum(["creator", "small_business", "agency", "enterprise", "other"]).optional(),
  companySize: z.string().optional(),
  primaryGoals: z.array(z.string()).optional(),
  intendedChannels: z.array(z.string()).optional(),
  organizationName: z.string().min(1).max(100).optional(),
  workspaceName: z.string().min(1).max(100).optional(),
  timezone: z.string().optional(),
  selectedPlan: z.enum(["free", "pro", "business", "enterprise"]).optional(),
  billingInterval: z.enum(["monthly", "yearly"]).optional(),
  currency: z.string().optional(),
  skip: z.boolean().optional(),
});

export type UpdateOnboardingStepInput = z.infer<typeof updateOnboardingStepSchema>;

export const updateChecklistSchema = z.object({
  dismissed: z.boolean().optional(),
});

export type UpdateChecklistInput = z.infer<typeof updateChecklistSchema>;
