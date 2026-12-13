import { z } from 'zod';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const LanguageCodeSchema = z.enum([
  'en',
  'hi',
  'bn',
  'es',
  'fr',
  'de',
  'pt',
  'ar',
  'zh',
  'ja',
]);

export const UrgencyLevelSchema = z.enum(['CRITICAL', 'HIGH', 'MODERATE', 'LOW']);
export type UrgencyLevel = z.infer<typeof UrgencyLevelSchema>;

export const EmergencyCategorySchema = z.enum([
  'road_accident',
  'flood_natural_disaster',
  'medical_emergency',
  'missing_person',
  'food_water_shortage',
  'public_safety_threat',
  'shelter_evacuation',
  'community_emergency',
  'other',
]);
export type EmergencyCategory = z.infer<typeof EmergencyCategorySchema>;

export const ActionItemSchema = z.object({
  title: z.string().min(1).max(200),
  explanation: z.string().min(1).max(800),
  priority: UrgencyLevelSchema,
  responsibleParty: z.string().min(1).max(160),
  requiredResources: z.array(z.string().max(160)).max(12),
  safetyPrecautions: z.array(z.string().max(300)).max(12),
  reason: z.string().min(1).max(500),
});
export type ActionItem = z.infer<typeof ActionItemSchema>;

export const LocationInsightSchema = z.object({
  text: z.string().min(1).max(300),
  source: z.enum(['USER_SUPPLIED', 'OBSERVED_IN_MEDIA', 'INFERRED']),
});

export const EmergencyAnalysisSchema = z.object({
  detectedLanguage: z.string().min(1).max(80),
  outputLanguage: z.string().min(1).max(40),
  mainProblem: z.string().min(1).max(300),
  category: EmergencyCategorySchema,
  summary: z.string().min(1).max(2000),
  urgency: UrgencyLevelSchema,
  urgencyRationale: z.string().min(1).max(600),
  confidence: z.number().min(0).max(100),
  confirmedFacts: z.array(z.string().max(500)).max(25),
  observations: z.array(z.string().max(500)).max(25),
  aiInterpretations: z.array(z.string().max(500)).max(25),
  potentialRisks: z.array(z.string().max(500)).max(25),
  unknownInformation: z.array(z.string().max(500)).max(25),
  affectedPeople: z.array(z.string().max(300)).max(20),
  location: LocationInsightSchema.nullable(),
  immediateActions: z.array(ActionItemSchema).max(10),
  nextSteps: z.array(ActionItemSchema).max(10),
  coordinationRequirements: z.array(ActionItemSchema).max(10),
  followUpActions: z.array(ActionItemSchema).max(10),
  requiredResources: z.array(z.string().max(200)).max(20),
  safetyWarnings: z.array(z.string().max(400)).max(15),
  requiresHumanVerification: z.literal(true),
});

export type EmergencyAnalysis = z.infer<typeof EmergencyAnalysisSchema>;

export const ServiceCategorySchema = z.enum([
  'government_emergency',
  'ambulance',
  'fire_rescue',
  'police',
  'hospital',
  'disaster_response',
  'verified_ngo',
  'shelter',
  'food_distribution',
  'local_support',
]);
export type ServiceCategory = z.infer<typeof ServiceCategorySchema>;

export const VerificationStatusSchema = z.enum(['VERIFIED_OFFICIAL', 'UNVERIFIED']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const ResourceItemSchema = z.object({
  id: z.string().min(1),
  organizationName: z.string().min(1).max(240),
  serviceCategory: ServiceCategorySchema,
  location: z.string().min(1).max(240),
  countryCode: z.string().max(10),
  contactInfo: z
    .object({
      emergencyNumber: z.string().max(80).optional(),
      phone: z.string().max(80).optional(),
      address: z.string().max(300).optional(),
    })
    .nullable(),
  officialWebsite: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'))
    .nullable(),
  sourceName: z.string().min(1).max(200),
  verificationStatus: VerificationStatusSchema,
  verificationNote: z.string().min(1).max(400),
  lastCheckedAt: z.string().nullable(),
});
export type ResourceItem = z.infer<typeof ResourceItemSchema>;

export const ResourceSearchRequestSchema = z.object({
  location: z.string().trim().max(200).optional().default(''),
  category: ServiceCategorySchema.or(z.literal('all')).optional().default('all'),
  includeUnverifiedDirectory: z.boolean().optional().default(true),
});

export const EvidenceSummarySchema = z.object({
  kind: z.enum(['text', 'image', 'audio', 'document']),
  label: z.string().min(1).max(200),
  mimeType: z.string().max(120).optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
});
export type EvidenceSummary = z.infer<typeof EvidenceSummarySchema>;

export const CreateReportRequestSchema = z.object({
  analysis: EmergencyAnalysisSchema,
  reportedLocation: z.string().max(240).nullable().optional(),
  evidenceSummary: z.array(EvidenceSummarySchema).max(15),
  recommendedResources: z.array(ResourceItemSchema).max(25),
  redactSensitiveInfo: z.boolean().optional().default(true),
  clientSubmissionId: z.string().min(1).max(80).optional(),
});

export const IncidentReportSchema = z.object({
  id: z.string().min(1),
  clientSubmissionId: z.string().min(1).max(80).optional(),
  createdAt: z.string().min(1),
  outputLanguage: z.string().min(1),
  detectedLanguage: z.string().min(1),
  category: EmergencyCategorySchema,
  summary: z.string().min(1),
  reportedLocation: z.string().nullable(),
  evidenceSummary: z.array(EvidenceSummarySchema),
  analysis: EmergencyAnalysisSchema,
  recommendedResources: z.array(ResourceItemSchema),
  verificationSources: z.array(
    z.object({
      name: z.string(),
      url: z
        .string()
        .url()
        .refine((u) => u.startsWith('https://') || u.startsWith('http://'))
        .nullable(),
      status: VerificationStatusSchema,
      checkedAt: z.string().nullable(),
    }),
  ),
  redactedForPublicShare: z.boolean(),
  preliminaryNotice: z.string().min(1),
});
export type IncidentReport = z.infer<typeof IncidentReportSchema>;
