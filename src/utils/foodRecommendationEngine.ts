import {
  FoodItem,
  FoodVerdict,
  HealthStatus,
  MealSlot,
  Medicine,
  Member,
  Reading,
} from '../types';
import { bmiInfo, bpStatus, sugarStatus } from './healthRules';

export type TrendDirection = 'improving' | 'steady' | 'rising' | 'no_data';
export type TimeOfDaySlot = 'breakfast' | 'lunch' | 'tea_snacks' | 'dinner';

export interface ActiveDietMode {
  id: 'low_sodium' | 'low_gi' | 'asian_bmi' | 'elder_friendly' | 'preventive';
  label: string;
  labelHi: string;
  tone: 'teal' | 'amber' | 'rose' | 'emerald';
}

export interface MemberNutritionProfile {
  hasReadings: boolean;
  bpElevated: boolean;
  bpCritical: boolean;
  bpStatus: HealthStatus | 'none';
  bpAvgSys: number | null;
  bpAvgDia: number | null;
  bpReadingsCount: number;
  sugarElevated: boolean;
  sugarCritical: boolean;
  sugarStatus: HealthStatus | 'none';
  sugarAvg: number | null;
  sugarIsFasting: boolean;
  estimatedHbA1c: number | null;
  sugarReadingsCount: number;
  bmiWatch: boolean;
  bmiValue: number | null;
  bmiStatus: HealthStatus | 'none';
  bmiCategoryLabel: string;
  latestWeightKg: number | null;
  isSenior: boolean;
  ageYears: number | null;
  trendDirection: TrendDirection;
  activeModes: ActiveDietMode[];
  conditionSummary: string;
}

export interface EvaluatedFood {
  food: FoodItem;
  verdict: FoodVerdict;
  personalizedReason: string | null;
  actionTip: string;
  matchScore: number;
  smartSwap: FoodItem | null;
  wasAdjustedByVitals: boolean;
}

export interface RecommendedMealBundle {
  slot: TimeOfDaySlot;
  slotLabel: string;
  slotLabelHi: string;
  bestPicks: Array<EvaluatedFood & { whyLine: string }>;
  smartSwaps: Array<{
    from: EvaluatedFood;
    to: FoodItem;
    benefit: string;
  }>;
}

export interface PlateEvaluation {
  verdict: 'balanced' | 'watch' | 'risk';
  verdictLabel: string;
  verdictLabelHi: string;
  bpLoadPct: number;
  bpLoadLabel: 'Low' | 'Moderate' | 'High';
  sugarSpikePct: number;
  sugarSpikeLabel: 'Low' | 'Moderate' | 'High';
  coachTip: string;
  coachTipHi: string;
}

export interface MedicineMealTip {
  id: string;
  medicineName: string;
  timingLabel: string;
  tip: string;
  tipHi: string;
  tone: 'teal' | 'amber';
}

function getAgeYears(dob?: string): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const m = now.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 125 ? age : null;
}

function normalizeStatus(status?: HealthStatus): 'green' | 'amber' | 'red' | 'none' {
  if (!status) return 'none';
  if (status === 'yellow' || status === 'amber') return 'amber';
  if (status === 'red') return 'red';
  return 'green';
}

function detectTrendDirection(readings: Reading[]): TrendDirection {
  const vitalReadings = readings
    .filter((r) => r.type === 'bp' || r.type === 'sugar')
    .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());

  if (vitalReadings.length === 0) return 'no_data';
  if (vitalReadings.length < 3) return 'steady';

  const scoreOf = (r: Reading) => {
    const s = normalizeStatus(r.status);
    if (s === 'red') return 2;
    if (s === 'amber') return 1;
    return 0;
  };

  const mid = Math.max(1, Math.floor(vitalReadings.length / 2));
  const recent = vitalReadings.slice(0, mid);
  const older = vitalReadings.slice(mid);

  const recentAvg = recent.reduce((sum, r) => sum + scoreOf(r), 0) / recent.length;
  const olderAvg = older.reduce((sum, r) => sum + scoreOf(r), 0) / older.length;

  if (recentAvg - olderAvg >= 0.35) return 'rising';
  if (olderAvg - recentAvg >= 0.35) return 'improving';
  return 'steady';
}

export function analyzeMemberNutritionProfile(
  member: Member | null,
  readings: Reading[],
  medicines: Medicine[] = []
): MemberNutritionProfile {
  const conditions = (member?.conditions || []).map((c) => c.toLowerCase());
  const medConditions = medicines.map((m) => `${m.condition || ''} ${m.name || ''}`.toLowerCase());
  const combinedText = [...conditions, ...medConditions].join(' ');

  const hasHypertensionCond =
    combinedText.includes('bp') ||
    combinedText.includes('hypertension') ||
    combinedText.includes('blood pressure') ||
    combinedText.includes('telma') ||
    combinedText.includes('amlodipine');

  const hasDiabetesCond =
    combinedText.includes('diabet') ||
    combinedText.includes('sugar') ||
    combinedText.includes('metformin') ||
    combinedText.includes('glycomet') ||
    combinedText.includes('glimepiride');

  const sorted = [...readings].sort(
    (a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()
  );

  // Last 7 days prioritized, fallback to 30 days
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent7 = sorted.filter((r) => new Date(r.takenAt).getTime() >= sevenDaysAgo);
  const sourceReadings = recent7.length > 0 ? recent7 : sorted;

  // BP analysis
  const bpList = sourceReadings.filter((r) => r.type === 'bp' && r.systolic && r.diastolic);
  const bpAvgSys = bpList.length
    ? Math.round(bpList.reduce((acc, r) => acc + (r.systolic || 0), 0) / bpList.length)
    : null;
  const bpAvgDia = bpList.length
    ? Math.round(bpList.reduce((acc, r) => acc + (r.diastolic || 0), 0) / bpList.length)
    : null;
  const latestBp = bpList[0];
  const bpAvgEval = bpAvgSys && bpAvgDia ? bpStatus(bpAvgSys, bpAvgDia) : null;
  const latestBpNorm = normalizeStatus(latestBp?.status);
  const bpAvgNorm = normalizeStatus(bpAvgEval?.status);

  const bpCritical = bpAvgNorm === 'red' || latestBpNorm === 'red';
  const bpElevated =
    bpCritical || bpAvgNorm === 'amber' || latestBpNorm === 'amber' || hasHypertensionCond;
  const effectiveBpStatus: HealthStatus | 'none' = bpAvgEval
    ? bpAvgEval.status
    : hasHypertensionCond
    ? 'amber'
    : 'none';

  // Sugar analysis
  const sugarList = sourceReadings.filter((r) => r.type === 'sugar' && r.sugar);
  const fastingList = sugarList.filter((r) => r.sugarContext === 'fasting');
  const activeSugarList = fastingList.length > 0 ? fastingList : sugarList;
  const sugarIsFasting = fastingList.length > 0 || sugarList.length === 0;
  const sugarAvg = activeSugarList.length
    ? Math.round(activeSugarList.reduce((acc, r) => acc + (r.sugar || 0), 0) / activeSugarList.length)
    : null;
  const latestSugar = sugarList[0];
  const sugarAvgEval = sugarAvg
    ? sugarStatus(sugarAvg, sugarIsFasting ? 'fasting' : 'random')
    : null;
  const latestSugarNorm = normalizeStatus(latestSugar?.status);
  const sugarAvgNorm = normalizeStatus(sugarAvgEval?.status);

  // Rough estimated HbA1c from mean blood glucose: (avg + 46.7) / 28.7
  const allSugarAvg = sugarList.length
    ? sugarList.reduce((acc, r) => acc + (r.sugar || 0), 0) / sugarList.length
    : null;
  const estimatedHbA1c = allSugarAvg ? Number(((allSugarAvg + 46.7) / 28.7).toFixed(1)) : null;

  const sugarCritical =
    sugarAvgNorm === 'red' || latestSugarNorm === 'red' || (estimatedHbA1c !== null && estimatedHbA1c >= 6.5);
  const sugarElevated =
    sugarCritical ||
    sugarAvgNorm === 'amber' ||
    latestSugarNorm === 'amber' ||
    (estimatedHbA1c !== null && estimatedHbA1c >= 5.7) ||
    hasDiabetesCond;
  const effectiveSugarStatus: HealthStatus | 'none' = sugarAvgEval
    ? sugarAvgEval.status
    : hasDiabetesCond
    ? 'amber'
    : 'none';

  // Asian BMI analysis (>= 23.0 is clinical Watch threshold)
  const weightList = sorted.filter((r) => r.type === 'weight' && r.weightKg);
  const latestWeightKg = weightList.length > 0 ? weightList[0].weightKg || null : null;
  const bmi = bmiInfo(latestWeightKg || undefined, member?.heightCm);
  const bmiWatch = bmi !== null && bmi.bmi >= 23.0;
  const bmiCategoryLabel = bmi
    ? bmi.bmi >= 25
      ? 'High (Asian BMI)'
      : bmi.bmi >= 23
      ? 'Watch (Asian BMI)'
      : bmi.bmi < 18.5
      ? 'Underweight'
      : 'Healthy'
    : 'Not recorded';

  const ageYears = getAgeYears(member?.dob);
  const relationLower = (member?.relation || '').toLowerCase();
  const isSenior =
    (ageYears !== null && ageYears >= 60) ||
    relationLower.includes('grandfather') ||
    relationLower.includes('grandmother') ||
    relationLower.includes('dada') ||
    relationLower.includes('dadi') ||
    relationLower.includes('nana') ||
    relationLower.includes('nani');

  const trendDirection = detectTrendDirection(sorted);

  const activeModes: ActiveDietMode[] = [];
  if (bpElevated) {
    activeModes.push({
      id: 'low_sodium',
      label: 'Low-Sodium Focus',
      labelHi: 'कम नमक (BP फोकस)',
      tone: bpCritical ? 'rose' : 'amber',
    });
  }
  if (sugarElevated) {
    activeModes.push({
      id: 'low_gi',
      label: 'Low-GI Sugar Control',
      labelHi: 'कम GI (शुगर नियंत्रण)',
      tone: sugarCritical ? 'rose' : 'amber',
    });
  }
  if (bmiWatch) {
    activeModes.push({
      id: 'asian_bmi',
      label: 'Portion Balance (Asian BMI)',
      labelHi: 'संतुलित मात्रा (Asian BMI)',
      tone: 'amber',
    });
  }
  if (isSenior) {
    activeModes.push({
      id: 'elder_friendly',
      label: 'Elder-Friendly Digestion',
      labelHi: 'बड़ों के लिए हल्का पाचन',
      tone: 'teal',
    });
  }
  if (activeModes.length === 0) {
    activeModes.push({
      id: 'preventive',
      label: 'Preventive Heart-Healthy',
      labelHi: 'हृदय-स्वस्थ संतुलित आहार',
      tone: 'emerald',
    });
  }

  const condParts: string[] = [];
  if (bpElevated) condParts.push('BP');
  if (sugarElevated) condParts.push('Sugar');
  if (bmiWatch && condParts.length < 2) condParts.push('BMI');
  const conditionSummary = condParts.length > 0 ? condParts.join(' & ') : 'Wellness';

  return {
    hasReadings: sorted.length > 0,
    bpElevated,
    bpCritical,
    bpStatus: effectiveBpStatus,
    bpAvgSys,
    bpAvgDia,
    bpReadingsCount: bpList.length,
    sugarElevated,
    sugarCritical,
    sugarStatus: effectiveSugarStatus,
    sugarAvg,
    sugarIsFasting,
    estimatedHbA1c,
    sugarReadingsCount: sugarList.length,
    bmiWatch,
    bmiValue: bmi ? bmi.bmi : null,
    bmiStatus: bmi ? bmi.status : 'none',
    bmiCategoryLabel,
    latestWeightKg,
    isSenior,
    ageYears,
    trendDirection,
    activeModes,
    conditionSummary,
  };
}

export function evaluateFoodForMember(
  food: FoodItem,
  profile: MemberNutritionProfile,
  allFoods: FoodItem[]
): EvaluatedFood {
  let verdict: FoodVerdict = food.baseVerdict;
  let personalizedReason: string | null = null;
  let actionTip = food.defaultTip;
  let wasAdjustedByVitals = false;

  // Deterministic clinical safety adjustments (priority: BP & Sugar high risks -> Moderate shifts -> BMI)
  if (profile.bpElevated && food.sodiumLevel === 'high') {
    verdict = 'limit';
    personalizedReason = 'High sodium for recent BP';
    actionTip = food.bpTip;
    wasAdjustedByVitals = true;
  } else if (profile.sugarElevated && food.glycemicImpact === 'high') {
    verdict = 'limit';
    personalizedReason = 'May spike blood sugar';
    actionTip = food.sugarTip;
    wasAdjustedByVitals = true;
  } else if (profile.sugarElevated && food.glycemicImpact === 'medium' && verdict === 'safe') {
    verdict = 'moderate';
    personalizedReason = 'Pair with fiber/protein for sugar';
    actionTip = food.sugarTip;
    wasAdjustedByVitals = true;
  } else if (profile.bpElevated && food.sodiumLevel === 'medium' && verdict === 'safe') {
    verdict = 'moderate';
    personalizedReason = 'Watch salt for BP control';
    actionTip = food.bpTip;
    wasAdjustedByVitals = true;
  } else if (profile.bmiWatch && food.calorieDensity === 'high') {
    verdict = verdict === 'safe' ? 'moderate' : 'limit';
    personalizedReason = 'Calorie-dense for Asian BMI ≥ 23';
    actionTip = food.bmiTip;
    wasAdjustedByVitals = true;
  } else if (verdict === 'safe') {
    // Positive personalization cues when food actively supports their vitals
    if (profile.bpElevated && food.potassiumRich && food.sodiumLevel === 'low') {
      personalizedReason = 'Low sodium & BP supportive';
      actionTip = food.bpTip;
    } else if (profile.sugarElevated && food.glycemicImpact === 'low' && food.fiberRich) {
      personalizedReason = 'Low GI for steady sugar';
      actionTip = food.sugarTip;
    } else if (profile.bmiWatch && food.calorieDensity === 'low' && food.fiberRich) {
      personalizedReason = 'Filling & light for BMI';
      actionTip = food.bmiTip;
    } else if (profile.isSenior && food.elderEasyDigest) {
      personalizedReason = 'Gentle & easy to digest';
    }
  } else if (verdict === 'moderate') {
    if (profile.sugarElevated && food.glycemicImpact === 'medium') {
      actionTip = food.sugarTip;
    } else if (profile.bpElevated && food.sodiumLevel !== 'low') {
      actionTip = food.bpTip;
    } else if (profile.bmiWatch) {
      actionTip = food.bmiTip;
    }
  }

  // Deterministic ranking score (0..100) for sorting & best-picks
  let matchScore = verdict === 'safe' ? 75 : verdict === 'moderate' ? 42 : 12;
  if (food.fiberRich) matchScore += 6;
  if (profile.bpElevated) {
    if (food.sodiumLevel === 'low' && food.potassiumRich) matchScore += 12;
    if (food.sodiumLevel === 'high') matchScore -= 20;
  }
  if (profile.sugarElevated) {
    if (food.glycemicImpact === 'low') matchScore += 12;
    if (food.glycemicImpact === 'high') matchScore -= 20;
  }
  if (profile.bmiWatch) {
    if (food.calorieDensity === 'low') matchScore += 8;
    if (food.calorieDensity === 'high') matchScore -= 12;
  }
  if (profile.isSenior && food.elderEasyDigest) {
    matchScore += 7;
  }

  const smartSwap = food.smartSwapId
    ? allFoods.find((f) => f.id === food.smartSwapId) || null
    : null;

  return {
    food,
    verdict,
    personalizedReason,
    actionTip,
    matchScore: Math.max(0, Math.min(100, matchScore)),
    smartSwap,
    wasAdjustedByVitals,
  };
}

export function detectTimeOfDaySlot(hour: number): TimeOfDaySlot {
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 19) return 'tea_snacks';
  return 'dinner';
}

function mapTimeSlotToDatasetSlot(slot: TimeOfDaySlot): MealSlot {
  if (slot === 'breakfast') return 'breakfast';
  if (slot === 'tea_snacks') return 'tea_snacks';
  return 'lunch_dinner';
}

export function getRecommendedForCurrentMeal(
  foods: FoodItem[],
  profile: MemberNutritionProfile,
  hour: number,
  overrideSlot?: TimeOfDaySlot
): RecommendedMealBundle {
  const slot = overrideSlot || detectTimeOfDaySlot(hour);
  const datasetSlot = mapTimeSlotToDatasetSlot(slot);

  const labelMap: Record<TimeOfDaySlot, { en: string; hi: string }> = {
    breakfast: { en: 'Breakfast', hi: 'नाश्ता (Breakfast)' },
    lunch: { en: 'Lunch', hi: 'दोपहर का भोजन (Lunch)' },
    tea_snacks: { en: 'Tea & Snacks', hi: 'शाम की चाय व स्नैक्स' },
    dinner: { en: 'Dinner', hi: 'रात का भोजन (Dinner)' },
  };

  const evaluated = foods.map((f) => evaluateFoodForMember(f, profile, foods));
  const inSlot = evaluated.filter((e) => e.food.mealSlot.includes(datasetSlot));

  // For dinner, prefer light/elderEasyDigest items even more
  const rankedSafe = inSlot
    .filter((e) => e.verdict === 'safe')
    .sort((a, b) => {
      const aDinnerBonus = slot === 'dinner' && a.food.elderEasyDigest ? 8 : 0;
      const bDinnerBonus = slot === 'dinner' && b.food.elderEasyDigest ? 8 : 0;
      return b.matchScore + bDinnerBonus - (a.matchScore + aDinnerBonus);
    });

  const bestPicks = rankedSafe.slice(0, 3).map((item) => {
    let whyLine = item.personalizedReason || 'Balanced everyday nutrition';
    if (profile.bpElevated && item.food.potassiumRich && item.food.sodiumLevel === 'low') {
      whyLine = 'Low sodium & potassium-rich for BP';
    } else if (profile.sugarElevated && item.food.glycemicImpact === 'low') {
      whyLine = 'Low-GI fiber keeps sugar steady';
    } else if (profile.bmiWatch && item.food.calorieDensity === 'low') {
      whyLine = 'Light, filling & Asian-BMI friendly';
    } else if (slot === 'dinner' && item.food.elderEasyDigest) {
      whyLine = 'Light & easy to digest for evening';
    }
    return { ...item, whyLine };
  });

  // Top 2 most relevant smart swaps for this slot (or overall if fewer in slot)
  const swapCandidates = [...inSlot, ...evaluated]
    .filter((e) => e.verdict !== 'safe' && e.smartSwap !== null)
    .filter((item, idx, arr) => arr.findIndex((x) => x.food.id === item.food.id) === idx)
    .sort((a, b) => {
      const aInSlot = a.food.mealSlot.includes(datasetSlot) ? 20 : 0;
      const bInSlot = b.food.mealSlot.includes(datasetSlot) ? 20 : 0;
      const aLimit = a.verdict === 'limit' ? 10 : 0;
      const bLimit = b.verdict === 'limit' ? 10 : 0;
      return bInSlot + bLimit - (aInSlot + aLimit);
    })
    .slice(0, 2)
    .map((e) => ({
      from: e,
      to: e.smartSwap as FoodItem,
      benefit: e.food.swapBenefit || 'Gentler on BP & blood sugar',
    }));

  return {
    slot,
    slotLabel: labelMap[slot].en,
    slotLabelHi: labelMap[slot].hi,
    bestPicks,
    smartSwaps: swapCandidates,
  };
}

export function evaluateMealPlate(
  selectedFoods: FoodItem[],
  profile: MemberNutritionProfile
): PlateEvaluation {
  if (selectedFoods.length === 0) {
    return {
      verdict: 'balanced',
      verdictLabel: 'Add items to test your plate',
      verdictLabelHi: 'प्लेट जांचने के लिए भोजन चुनें',
      bpLoadPct: 0,
      bpLoadLabel: 'Low',
      sugarSpikePct: 0,
      sugarSpikeLabel: 'Low',
      coachTip: 'Tap "+ Add to Plate" on up to 4 foods below to simulate a full meal.',
      coachTipHi: 'पूर्ण भोजन की जांच के लिए नीचे से 4 खाद्य पदार्थों तक चुनें।',
    };
  }

  const numMap = { low: 18, medium: 52, high: 88 };
  const hasFiberBuffer = selectedFoods.some((f) => f.fiberRich);
  const hasPotassiumBuffer = selectedFoods.some((f) => f.potassiumRich && f.sodiumLevel === 'low');

  const avgSodium =
    selectedFoods.reduce((sum, f) => sum + numMap[f.sodiumLevel], 0) / selectedFoods.length;
  const maxSodium = Math.max(...selectedFoods.map((f) => numMap[f.sodiumLevel]));
  let bpLoadPct = Math.round(avgSodium * 0.55 + maxSodium * 0.45);
  if (profile.bpElevated) bpLoadPct = Math.min(100, bpLoadPct + 12);
  if (hasPotassiumBuffer && maxSodium < 80) bpLoadPct = Math.max(12, bpLoadPct - 10);

  const avgSugar =
    selectedFoods.reduce((sum, f) => sum + numMap[f.glycemicImpact], 0) / selectedFoods.length;
  const maxSugar = Math.max(...selectedFoods.map((f) => numMap[f.glycemicImpact]));
  let sugarSpikePct = Math.round(avgSugar * 0.55 + maxSugar * 0.45);
  if (profile.sugarElevated) sugarSpikePct = Math.min(100, sugarSpikePct + 12);
  if (hasFiberBuffer && selectedFoods.length >= 2) sugarSpikePct = Math.max(12, sugarSpikePct - 12);

  const bpLoadLabel: 'Low' | 'Moderate' | 'High' =
    bpLoadPct >= 70 ? 'High' : bpLoadPct >= 42 ? 'Moderate' : 'Low';
  const sugarSpikeLabel: 'Low' | 'Moderate' | 'High' =
    sugarSpikePct >= 70 ? 'High' : sugarSpikePct >= 42 ? 'Moderate' : 'Low';

  const highSodiumItem = selectedFoods.find((f) => f.sodiumLevel === 'high');
  const highSugarItem = selectedFoods.find((f) => f.glycemicImpact === 'high');

  let verdict: 'balanced' | 'watch' | 'risk' = 'balanced';
  let verdictLabel = 'Balanced & Safe';
  let verdictLabelHi = 'संतुलित और सुरक्षित प्लेट';
  let coachTip =
    'Well-balanced combination with gentle blood pressure and glucose load.';
  let coachTipHi =
    'यह प्लेट BP और शुगर दोनों के लिए संतुलित और सुरक्षित संयोजन है।';

  if (bpLoadPct >= 70 || sugarSpikePct >= 70) {
    verdict = 'risk';
    verdictLabel = 'High BP or Sugar Load';
    verdictLabelHi = 'उच्च BP या शुगर का जोखिम';

    if (highSodiumItem && bpLoadPct >= sugarSpikePct) {
      coachTip = `${highSodiumItem.name} drives up this plate's sodium load — swapping it for Fresh Mint Chutney or plain curd brings BP load back to Green.`;
      coachTipHi = `${highSodiumItem.hindiName || highSodiumItem.name} से प्लेट में सोडियम बढ़ रहा है — इसे हरी चटनी या दही से बदलें।`;
    } else if (highSugarItem) {
      coachTip = `${highSugarItem.name} raises this meal's glucose spike — reduce its portion or swap it for a low-GI option with salad/curd.`;
      coachTipHi = `${highSugarItem.hindiName || highSugarItem.name} से शुगर तेज़ी से बढ़ सकती है — इसकी मात्रा कम करें या कम-GI विकल्प चुनें।`;
    }
  } else if (bpLoadPct >= 42 || sugarSpikePct >= 42) {
    verdict = 'watch';
    verdictLabel = 'Watch Portion / Pairing';
    verdictLabelHi = 'मात्रा और संयोजन पर ध्यान दें';

    if (!hasFiberBuffer) {
      coachTip =
        'Adding a bowl of Kachumber Salad or plain curd before eating will noticeably soften the post-meal sugar curve.';
      coachTipHi =
        'भोजन से पहले एक कटोरी सलाद या ताज़ा दही जोड़ने से शुगर स्पाइक कम होगा।';
    } else if (highSugarItem) {
      coachTip = `Good fiber support on your plate — keeping ${highSugarItem.name} to a small portion keeps this meal steady.`;
      coachTipHi = `प्लेट में फाइबर अच्छा है — ${highSugarItem.hindiName || highSugarItem.name} की मात्रा सीमित रखें।`;
    } else {
      coachTip =
        'Moderate load overall — keep added salt and oil minimal and take a relaxed 15-minute walk after eating.';
      coachTipHi =
        'संतुलित मात्रा रखें, ऊपर से नमक कम डालें और भोजन के बाद 15 मिनट हल्की सैर करें।';
    }
  } else if (hasFiberBuffer && selectedFoods.length >= 2) {
    coachTip =
      'Great protein & fiber balance — this plate supports smooth blood pressure and steady post-meal glucose.';
    coachTipHi =
      'बढ़िया प्रोटीन और फाइबर संतुलन — यह भोजन BP और शुगर दोनों को स्थिर रखने में मदद करता है।';
  }

  return {
    verdict,
    verdictLabel,
    verdictLabelHi,
    bpLoadPct,
    bpLoadLabel,
    sugarSpikePct,
    sugarSpikeLabel,
    coachTip,
    coachTipHi,
  };
}

export function getMedicineMealTips(medicines: Medicine[]): MedicineMealTip[] {
  if (!medicines || medicines.length === 0) return [];
  const tips: MedicineMealTip[] = [];

  for (const med of medicines) {
    const raw = `${med.instructions || ''} ${med.usageTiming || ''} ${(med.times || []).join(' ')}`.toLowerCase();
    if (
      raw.includes('empty stomach') ||
      raw.includes('before breakfast') ||
      raw.includes('before food') ||
      raw.includes('before meal')
    ) {
      tips.push({
        id: `${med.id}_before`,
        medicineName: med.name,
        timingLabel: 'Before food / Empty stomach',
        tip: `${med.name} is logged before food — keep a 30–60 min gap before breakfast or morning chai as advised.`,
        tipHi: `${med.name} खाली पेट/भोजन से पहले दर्ज है — नाश्ते या चाय से पहले उचित अंतराल रखें।`,
        tone: 'amber',
      });
    } else if (
      raw.includes('after food') ||
      raw.includes('after meal') ||
      raw.includes('after breakfast') ||
      raw.includes('after dinner') ||
      raw.includes('with meal') ||
      raw.includes('with food')
    ) {
      tips.push({
        id: `${med.id}_after`,
        medicineName: med.name,
        timingLabel: 'Take with / after food',
        tip: `${med.name} is logged after meals — pair with a light, balanced meal rather than an empty stomach.`,
        tipHi: `${med.name} भोजन के बाद दर्ज है — इसे हल्के और संतुलित भोजन के साथ लें।`,
        tone: 'teal',
      });
    } else if (raw.includes('night') || raw.includes('bedtime') || raw.includes('pm')) {
      tips.push({
        id: `${med.id}_night`,
        medicineName: med.name,
        timingLabel: 'Evening / Night schedule',
        tip: `${med.name} has an evening schedule — finishing an early, light dinner supports restful night routines.`,
        tipHi: `${med.name} शाम/रात के समय दर्ज है — हल्का और समय पर डिनर बेहतर रहता है।`,
        tone: 'teal',
      });
    }
    if (tips.length >= 2) break;
  }

  // If medicines exist without explicit meal text, still show 1 gentle routine reminder
  if (tips.length === 0 && medicines.length > 0) {
    const first = medicines[0];
    tips.push({
      id: `${first.id}_general`,
      medicineName: first.name,
      timingLabel: first.times?.[0] ? `Scheduled ${first.times[0]}` : 'Daily schedule',
      tip: `${first.name} (${first.dose}) is active — follow the meal-timing guidance written on your prescription.`,
      tipHi: `${first.name} (${first.dose}) सक्रिय है — पर्चे पर लिखे भोजन-समय का पालन करें।`,
      tone: 'teal',
    });
  }

  return tips;
}

export function buildDeterministicDailyInsight(
  memberName: string,
  profile: MemberNutritionProfile,
  bestPicks: Array<{ food: FoodItem }>,
  language: 'en' | 'hi'
): string {
  const firstName = memberName.split(' ')[0] || 'Your';
  const pick1 = bestPicks[0]?.food.name || 'Moong Dal Khichdi';
  const pick2 = bestPicks[1]?.food.name || 'Oats Vegetable Upma';

  if (language === 'hi') {
    if (!profile.hasReadings) {
      return `${firstName} के लिए ताज़ा BP या शुगर रीडिंग जोड़ें ताकि भोजन सुझाव और सटीक हो सकें। अभी के लिए कम नमक, भरपूर फाइबर और ${pick1} जैसे हल्के घर के भोजन चुनें।`;
    }
    if (profile.bpElevated && profile.sugarElevated) {
      return `${firstName} के हालिया BP और शुगर रुझान के अनुसार आज कम नमक और कम-GI भोजन प्राथमिकता दें। ${pick1} या ${pick2} चुनें और अचार, पापड़ व मीठी चाय से बचें।`;
    }
    if (profile.bpElevated) {
      return `${firstName} का हालिया BP थोड़ा बढ़ा हुआ रहा है। आज ${pick1} जैसे कम-सोडियम घर के भोजन चुनें और अचार, पैकेट नमकीन व अतिरिक्त नमक से परहेज़ रखें।`;
    }
    if (profile.sugarElevated) {
      return `${firstName} के हालिया शुगर स्तर को स्थिर रखने के लिए भोजन से पहले सलाद लें और बिना चीनी की चाय पिएं। ${pick1} और ${pick2} आज के लिए सुरक्षित विकल्प हैं।`;
    }
    if (profile.bmiWatch) {
      return `${firstName} का Asian BMI ध्यान देने की सीमा में है। प्रोटीन व फाइबर से भरपूर ${pick1} चुनें और तले नाश्ते की जगह भुना मखाना या फल लें।`;
    }
    return `${firstName} के सभी हालिया वाइटल्स संतुलित हैं। इसी लय को बनाए रखने के लिए घर का संतुलित भोजन जैसे ${pick1} और रोज़ाना ताज़ा फल-सलाद शामिल रखें।`;
  }

  if (!profile.hasReadings) {
    return `Log a quick BP or Blood Sugar check for ${firstName} to unlock personalised vitals-based meal guidance. Meanwhile, balanced home staples like ${pick1} and unsweetened chai keep everyday nutrition steady.`;
  }
  if (profile.bpElevated && profile.sugarElevated) {
    return `${firstName}'s recent BP and sugar trends call for low-sodium, low-GI meals today. Prioritizing ${pick1} or ${pick2} while skipping pickles and sweetened chai helps support steadier readings.`;
  }
  if (profile.bpElevated) {
    return `${firstName}'s recent blood pressure readings averaged slightly high${
      profile.bpAvgSys && profile.bpAvgDia ? ` (${profile.bpAvgSys}/${profile.bpAvgDia} mmHg)` : ''
    }. Choosing low-sodium meals like ${pick1} and avoiding pickles or salted snacks today helps support calmer BP.`;
  }
  if (profile.sugarElevated) {
    return `${firstName}'s recent blood sugar readings benefit from slow-release fiber and protein pairings. Starting meals with salad, choosing ${pick1}, and keeping chai unsweetened helps prevent post-meal spikes.`;
  }
  if (profile.bmiWatch) {
    return `${firstName}'s Asian BMI (${profile.bmiValue}) is in the watch range. Focusing on high-fiber, moderate-portion meals like ${pick1} and swapping fried snacks for roasted makhana supports gentle balance.`;
  }
  return `${firstName}'s recent vitals look well-balanced and steady. Keep up the momentum with wholesome home meals like ${pick1}, fresh fruit, and plenty of water through the day.`;
}
