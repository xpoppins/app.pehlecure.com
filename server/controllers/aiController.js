const Member = require('../models/Member');

const VALID_STATUSES = new Set(['green', 'amber', 'yellow', 'red', 'none']);
const VALID_TRENDS = new Set(['improving', 'steady', 'rising', 'no_data']);
const VALID_LANGUAGES = new Set(['en', 'hi']);

// Lightweight in-memory cache keyed by strictly anonymised vitals signature
const insightCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function sanitizeShortMetric(val, maxLen = 24) {
  if (typeof val !== 'string' && typeof val !== 'number') return '';
  return String(val)
    .replace(/[^\d./\-\sA-Za-z%()]/g, '')
    .trim()
    .slice(0, maxLen);
}

function buildFallbackInsight({ bpStatus, sugarStatus, bmiCategory, language }) {
  const bpHigh = bpStatus === 'amber' || bpStatus === 'yellow' || bpStatus === 'red';
  const sugarHigh = sugarStatus === 'amber' || sugarStatus === 'yellow' || sugarStatus === 'red';
  const bmiHigh = /watch|high/i.test(bmiCategory || '');

  if (language === 'hi') {
    if (bpHigh && sugarHigh) {
      return 'आज कम नमक और कम-GI घर के भोजन जैसे मूंग दाल खिचड़ी या ओट्स उपमा चुनें। अचार, पापड़ और मीठी चाय से बचें ताकि BP और शुगर स्थिर रहें।';
    }
    if (bpHigh) {
      return 'हालिया BP रुझान को देखते हुए कम सोडियम वाला ताज़ा घर का खाना प्राथमिकता दें। अचार, पैकेट नमकीन और ऊपर से नमक डालने से बचें।';
    }
    if (sugarHigh) {
      return 'भोजन से पहले एक कटोरी खीरा-टमाटर सलाद लें और चाय बिना चीनी की पिएं। फाइबर व प्रोटीन युक्त भोजन से पोस्ट-मील शुगर स्थिर रहती है।';
    }
    if (bmiHigh) {
      return 'संतुलित मात्रा में उच्च-फाइबर भोजन जैसे दाल, हरी सब्ज़ियाँ और भुना मखाना चुनें। हल्के डिनर और नियमित सैर से ऊर्जा बनी रहती है।';
    }
    return 'हालिया स्वास्थ्य रुझान संतुलित दिख रहे हैं। घर के हल्के भोजन, ताज़े फल और पर्याप्त पानी की अच्छी आदत जारी रखें।';
  }

  if (bpHigh && sugarHigh) {
    return 'Prioritize low-sodium, low-GI home meals like Moong Dal Khichdi or Oats Upma today. Skipping pickles, salted snacks, and sweetened chai supports calmer BP and steadier post-meal sugar.';
  }
  if (bpHigh) {
    return 'With recent BP readings running slightly elevated, lean toward fresh potassium-rich home meals like lauki sabzi, dal, and plain curd. Avoid pickles, papads, and packaged salty snacks today.';
  }
  if (sugarHigh) {
    return 'Starting meals with a cucumber-tomato salad and keeping chai unsweetened helps blunt post-meal sugar rises. Pair grains with generous dal, curd, or moong dal chilla for steady energy.';
  }
  if (bmiHigh) {
    return 'Focus on fiber-rich, moderate-portion plates such as dal, green vegetables, and roasted makhana instead of fried snacks. Light early dinners support gentle Asian BMI balance.';
  }
  return 'Recent vital trends look calm and balanced. Continue enjoying home-cooked meals with dal, seasonal vegetables, fresh whole fruits, and steady hydration through the day.';
}

exports.getFoodInsight = async (req, res) => {
  try {
    const body = req.body || {};

    // Role-scoped member ownership check when memberId is provided
    if (body.memberId && typeof body.memberId === 'string') {
      const targetId = body.memberId.trim();
      if (req.user.role !== 'manager' && String(req.user.memberId) !== targetId) {
        return res
          .status(403)
          .json({ message: 'Members can only request diet insights for their own profile.' });
      }
      if (req.user.role === 'manager') {
        const exists = await Member.exists({ _id: targetId, familyId: req.user.familyId });
        if (!exists) {
          return res.status(404).json({ message: 'Selected family member was not found.' });
        }
      }
    }

    // Strictly anonymised allowlisted fields ONLY (never accept names, emails, or personal notes)
    const bpStatus = VALID_STATUSES.has(body.bpStatus) ? body.bpStatus : 'none';
    const sugarStatus = VALID_STATUSES.has(body.sugarStatus) ? body.sugarStatus : 'none';
    const trendDirection = VALID_TRENDS.has(body.trendDirection) ? body.trendDirection : 'steady';
    const language = VALID_LANGUAGES.has(body.language) ? body.language : 'en';
    const bpAvg = sanitizeShortMetric(body.bpAvg, 20);
    const sugarAvg = sanitizeShortMetric(body.sugarAvg, 20);
    const bmiCategory = sanitizeShortMetric(body.bmiCategory, 28);

    const cacheKey = `${bpStatus}|${bpAvg}|${sugarStatus}|${sugarAvg}|${bmiCategory}|${trendDirection}|${language}`;
    const cached = insightCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json({ insight: cached.insight, source: cached.source, cached: true });
    }

    const fallback = buildFallbackInsight({ bpStatus, sugarStatus, bmiCategory, language });
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.json({ insight: fallback, source: 'deterministic' });
    }

    try {
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'You are a warm, practical family nutrition educator writing for an Indian household health tracker (pehleCURE).',
        'STRICT RULES:',
        '- Write EXACTLY 2 short, calm, practical sentences (max 42 words total).',
        '- NEVER diagnose any condition, prescribe treatment, or mention changing medication doses.',
        '- Mention 1-2 everyday home meal or swap ideas (e.g., dal, khichdi, oats, salad, unsweetened chai, skipping pickles/sweets).',
        `- Output language: ${language === 'hi' ? 'Simple polite Hindi (Devanagari)' : 'Clear, warm English'}.`,
        'Anonymised vital summary:',
        `- Blood Pressure status: ${bpStatus}${bpAvg ? ` (avg ${bpAvg})` : ''}`,
        `- Blood Sugar status: ${sugarStatus}${sugarAvg ? ` (avg ${sugarAvg})` : ''}`,
        `- Asian BMI category: ${bmiCategory || 'not recorded'}`,
        `- 7-day trend: ${trendDirection}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });

      const text = (response.text || '').replace(/\s+/g, ' ').trim();
      if (text && text.length >= 20 && text.length <= 420) {
        insightCache.set(cacheKey, {
          insight: text,
          source: 'ai',
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        return res.json({ insight: text, source: 'ai' });
      }
    } catch (aiErr) {
      console.warn('[FoodInsight] Falling back to deterministic engine:', aiErr?.message || aiErr);
    }

    insightCache.set(cacheKey, {
      insight: fallback,
      source: 'deterministic',
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return res.json({ insight: fallback, source: 'deterministic' });
  } catch (err) {
    console.error('[FoodInsight] Unexpected error:', err?.message || err);
    return res.status(500).json({ message: 'Could not generate daily diet insight.' });
  }
};
