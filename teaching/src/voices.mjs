// The guru's voice in every language unless the learner chooses otherwise: the owner's choice by ear, 27 Dec 2026.
export const GURU = 'aparna_en_edtech'
// Bulbul v4 Flash personas tagged for each language. The first is used when the learner wants each language's own voice.
// Aparna and Shruti were chosen by ear on 25 Dec 2026, and Arnab for Bengali on 27 Dec. The other languages still need a listening check: npm run prepare-content audition
export const VOICES = {
  'en-IN': {language: 'English', script: 'Latin', label: 'English', voices: ['aparna_en_edtech', 'kalpit_en_edtech']},
  'hi-IN': {language: 'Hindi', script: 'Devanagari', label: 'हिन्दी', voices: ['shruti_hi_edtech', 'ratan_hi_documentary']},
  'bn-IN': {language: 'Bengali', script: 'Bengali', label: 'বাংলা', voices: ['arnab_bn_conversation', 'roopa_bn_conversational']},
  'ta-IN': {language: 'Tamil', script: 'Tamil', label: 'தமிழ்', voices: ['meenakshi_ta_narration', 'vijay_ta_narration']},
  'te-IN': {language: 'Telugu', script: 'Telugu', label: 'తెలుగు', voices: ['kavitha_te_narration', 'tarun_te_narration']},
  'kn-IN': {language: 'Kannada', script: 'Kannada', label: 'ಕನ್ನಡ', voices: ['chaitra_kn_narration', 'prajwal_kn_narration']},
  'ml-IN': {language: 'Malayalam', script: 'Malayalam', label: 'മലയാളം', voices: ['anagha_ml_companion', 'midhun_ml_companion']},
  'mr-IN': {language: 'Marathi', script: 'Devanagari', label: 'मराठी', voices: ['mrunal_mr_narration', 'soham_mr_narration']},
  'gu-IN': {language: 'Gujarati', script: 'Gujarati', label: 'ગુજરાતી', voices: ['pooja_gu_conversational', 'bhavik_gu_conversation']},
  'pa-IN': {language: 'Punjabi', script: 'Gurmukhi', label: 'ਪੰਜਾਬੀ', voices: ['harpreet_pa_narration', 'anand_pa_conversation']},
  'od-IN': {language: 'Odia', script: 'Oriya', label: 'ଓଡ଼ିଆ', voices: ['jyotirmayee_or_edtech', 'debasish_or_narration']}
}
// Translated by Sarvam's models and not yet reviewed by a speaker. The page marks them as beta.
export const isBeta = locale => !['en-IN', 'hi-IN', 'bn-IN'].includes(locale)
// The voice for a reply in another language. A default voice leads to that language's default.
// Any other choice keeps to a man's or a woman's voice. Women's voices come first, except in Bengali.
const woman = locale => locale === 'bn-IN' ? 1 : 0
export function voiceLike(locale, voice, from) {
  if (!VOICES[from].voices.includes(voice) && ALL.has(voice)) return voice // already kept from another language
  const at = VOICES[from].voices.indexOf(voice)
  if (at < 1) return VOICES[locale].voices[0]
  return VOICES[locale].voices[at === woman(from) ? woman(locale) : 1 - woman(locale)]
}
// Any persona can speak any language (Sarvam's docs, and a test of three voices in five languages on 27 Dec 2026), so a learner may keep one voice throughout.
const ALL = new Set(Object.values(VOICES).flatMap(v => v.voices))
export const pickVoice = (_locale, wanted) => ALL.has(wanted) ? wanted : GURU

// True when the letters are mostly in the script that language is written in.
export function inScript(text, locale) {
  const letters = text.match(/\p{L}/gu) || []
  const own = text.match(new RegExp(`\\p{Script=${VOICES[locale].script}}`, 'gu')) || []
  const ownLetters = own.filter(c => /\p{L}/u.test(c))
  return letters.length > 0 && ownLetters.length / letters.length >= 0.7
}
