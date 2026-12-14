export type UserRole = 'manager' | 'member';

export interface UserPreferences {
  weightUnit?: 'kg' | 'lbs';
  sugarUnit?: 'mg/dL' | 'mmol/L';
  defaultVitalTab?: 'bp' | 'sugar' | 'weight';
  voiceInputEnabled?: boolean;
  reducedMotion?: boolean;
  redZoneAlertsEnabled?: boolean;
  confirmUnusualReadings?: boolean;
  reminderMorning?: string;
  reminderEvening?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  familyId: string;
  memberId: string;
  avatarUrl?: string;
  onboardingCompleted?: boolean;
  hasPassword?: boolean;
  preferences?: UserPreferences;
}

export interface Family {
  id: string;
  name: string;
  inviteCode: string;
  managerUid?: string;
}

export interface Member {
  id: string;
  familyId: string;
  userUid?: string;
  userId?: string;
  name: string;
  relation: string;
  gender?: 'male' | 'female' | 'other';
  dob?: string;
  heightCm?: number;
  conditions: string[];
  goals?: string[];
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
  hasLogin: boolean;
  notes?: string;
  avatarUrl?: string;
}

export type ReadingType = 'bp' | 'sugar' | 'weight' | 'pulse';
export type SugarContext = 'fasting' | 'after_meal' | 'random';
export type HealthStatus = 'green' | 'amber' | 'yellow' | 'red';

export interface Reading {
  id: string;
  memberId: string;
  familyId: string;
  type: ReadingType;
  // BP
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  // Sugar
  sugar?: number;
  sugarContext?: SugarContext;
  // Weight
  weightKg?: number;
  // Status
  status: HealthStatus;
  statusText: string;
  note?: string;
  takenAt: string; // ISO string
  addedByUid?: string;
  addedBy?: string;
}

export interface MedicineSalt {
  name: string;
  amount: string;
}

export interface MedicineComposition {
  salts: MedicineSalt[];
}

export interface Medicine {
  id: string;
  familyId: string;
  memberId: string;
  name: string;
  dose: string;
  times: string[]; // e.g. ["08:00 AM", "08:00 PM"]
  days: string[]; // e.g. ["Daily"] or ["Mon", "Wed", "Fri"]
  instructions?: string; // e.g. "After breakfast"
  condition?: string; // e.g. "Hypertension (BP)", "Type-2 Diabetes"
  use?: string; // primary clinical use
  usageTiming?: string; // when and how to take
  precautions?: string[]; // warning points
  genericName?: string;
  dosageForm?: string;
  strength?: string;
  manufacturer?: string;
  composition?: MedicineComposition;
  prescriptionRequired?: boolean;
  prescribedBy?: string;
  takenToday?: boolean;
}

export interface MedicineInfo {
  id?: string;
  name: string;
  brandName?: string;
  genericName?: string;
  dosageForm?: string; // e.g. Tablet, Capsule, Syrup, Inhaler
  strength?: string; // e.g. 650mg, 500mg + 125mg
  manufacturer?: string;
  composition?: MedicineComposition;
  aliases?: string[]; // Brand names & synonyms (e.g. Telma, Glycomet, Pan-D, Dolo)
  category?: string;
  conditions: string[]; // which conditions it is used for
  primaryUses?: string[]; // specific clinical uses
  use: string; // primary use and how it works
  standardDosage: string; // dosage guidance
  usageTiming: string; // when and how to take
  precautions: string[]; // warnings and precautions
  sideEffects?: string[]; // common side effects
  storageConditions?: string;
  prescriptionRequired?: boolean;
  searchKeywords?: string[];
  source?: 'database' | 'ai' | 'fda';
}

export interface Appointment {
  id: string;
  familyId: string;
  memberId: string;
  doctorId?: string;
  doctorName: string;
  specialty: string;
  clinic: string;
  date: string;
  time: string;
  notes?: string;
  feeInr?: number;
  autoShareSummary?: boolean;
  askGenericSwitch?: boolean;
  status?: 'scheduled' | 'live' | 'completed' | 'cancelled';
  meetingRoomCode?: string;
  createdAt?: string;
}

export type DoctorSpecialty =
  | 'General Physician'
  | 'Diabetologist'
  | 'Cardiologist'
  | 'Elder Care';

export interface DoctorSlot {
  slotId: string;
  label: string;
  startsAt?: string;
  isAvailable: boolean;
}

export interface ConsultDoctor {
  id: string;
  externalDoctorId?: string;
  sourceSystem?: 'local' | 'doctor_app' | 'partner_network' | 'test_sandbox';
  name: string;
  specialty: DoctorSpecialty;
  qualification: string;
  nmcRegistrationNo?: string;
  hospitalAffiliation?: string;
  bio?: string;
  experienceYears: number;
  languages: string[];
  rating: number;
  consultCount: number;
  feeInr: number;
  isOnlineNow: boolean;
  nextSlotLabel: string;
  availableSlots?: DoctorSlot[];
  avatarUrl?: string;
  isVerified: boolean;
  active: boolean;
  gender?: 'male' | 'female';
}

export interface ConsultDoctorsResponse {
  doctors: ConsultDoctor[];
  comingSoon: boolean;
  earlyAccessJoined: boolean;
  provider?: string;
}

export interface EarlyAccessResponse {
  joined: boolean;
  alreadyJoined?: boolean;
  message: string;
}

export interface FamilyAlert {
  id: string;
  familyId: string;
  memberId: string;
  memberName: string;
  type: ReadingType;
  status: 'red' | 'amber';
  valueText: string;
  message: string;
  createdAt: string;
}

export type MealSlot = 'breakfast' | 'lunch_dinner' | 'tea_snacks' | 'sweets_drinks';
export type NutritionLevel = 'low' | 'medium' | 'high';
export type FoodVerdict = 'safe' | 'moderate' | 'limit';

export type FoodIconKey =
  | 'karela'
  | 'paratha'
  | 'khichdi'
  | 'makhana'
  | 'chai'
  | 'sweets'
  | 'dal_bowl'
  | 'roti_sabzi'
  | 'idli_sambar'
  | 'oats_bowl'
  | 'salad_bowl'
  | 'curd_bowl'
  | 'eggs_plate'
  | 'fruit_plate'
  | 'pickle_papad'
  | 'rice_bowl'
  | 'fried_snack'
  | 'smoothie_glass'
  | 'soup_bowl'
  | 'nuts_bowl'
  | 'chilla_plate'
  | 'grilled_plate'
  | 'toast_plate'
  | 'dhokla_plate'
  | 'tea_cup'
  | 'coconut_water';

export interface FoodItem {
  id: string;
  name: string;
  nameHi?: string;
  hindiName?: string;
  category: string;
  status: HealthStatus;
  portionAdvice: string;
  portionAdviceHi: string;
  note: string;
  noteHi: string;
  gi?: NutritionLevel;
  // Enriched Smart Food Guide fields
  mealSlot: MealSlot[];
  iconKey: FoodIconKey;
  glycemicImpact: NutritionLevel;
  sodiumLevel: NutritionLevel;
  calorieDensity: NutritionLevel;
  fiberRich: boolean;
  potassiumRich: boolean;
  elderEasyDigest: boolean;
  baseVerdict: FoodVerdict;
  defaultTip: string;
  bpTip: string;
  sugarTip: string;
  bmiTip: string;
  smartSwapId: string | null;
  swapBenefit: string;
  tags: string[];
}

export interface HealthScoreDetails {
  score: number;
  category: 'New Member' | 'Excellent' | 'Good' | 'Fair' | 'Needs Attention';
  explanation: string;
  streakDays: number;
  redCount: number;
  amberCount: number;
  greenCount: number;
}

export type TreeOverviewStatus = 'optimal' | 'watch' | 'critical' | 'awaiting';
export type TreeOverviewAgeGroup = 'senior' | 'adult' | 'young' | 'child' | 'unknown';

export interface TreeOverviewMember {
  _id: string;
  id: string;
  name: string;
  relation: string;
  gender: 'male' | 'female' | 'other';
  ageGroup: TreeOverviewAgeGroup;
  isManager: boolean;
  isSelf: boolean;
  overviewStatus: TreeOverviewStatus;
  lastActiveAt: string | null;
}

export interface FamilyTreeOverviewResponse {
  familyName: string;
  members: TreeOverviewMember[];
}
