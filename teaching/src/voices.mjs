// Bulbul v4 Flash personas tagged for each language. The first is the default.
// Aparna, Shruti and Roopa were chosen by ear on 25 Dec 2026. The other languages still need a listening check: npm run prepare-content audition
export const VOICES = {
  'en-IN': {language: 'English', script: 'Latin', label: 'English', voices: ['aparna_en_edtech', 'kalpit_en_edtech']},
  'hi-IN': {language: 'Hindi', script: 'Devanagari', label: 'हिन्दी', voices: ['shruti_hi_edtech', 'ratan_hi_documentary']},
  'bn-IN': {language: 'Bengali', script: 'Bengali', label: 'বাংলা', voices: ['roopa_bn_conversational', 'arnab_bn_conversation']},
  'ta-IN': {language: 'Tamil', script: 'Tamil', label: 'தமிழ்', voices: ['meenakshi_ta_narration', 'vijay_ta_narration']},
  'te-IN': {language: 'Telugu', script: 'Telugu', label: 'తెలుగు', voices: ['kavitha_te_narration', 'tarun_te_narration']},
  'kn-IN': {language: 'Kannada', script: 'Kannada', label: 'ಕನ್ನಡ', voices: ['chaitra_kn_narration', 'prajwal_kn_narration']},
  'ml-IN': {language: 'Malayalam', script: 'Malayalam', label: 'മലയാളം', voices: ['anagha_ml_companion', 'midhun_ml_companion']},
  'mr-IN': {language: 'Marathi', script: 'Devanagari', label: 'मराठी', voices: ['mrunal_mr_narration', 'soham_mr_narration']},
  'gu-IN': {language: 'Gujarati', script: 'Gujarati', label: 'ગુજરાતી', voices: ['pooja_gu_conversational', 'bhavik_gu_conversation']},
  'pa-IN': {language: 'Punjabi', script: 'Gurmukhi', label: 'ਪੰਜਾਬੀ', voices: ['harpreet_pa_narration', 'anand_pa_conversation']},
  'od-IN': {language: 'Odia', script: 'Oriya', label: 'ଓଡ଼ିଆ', voices: ['jyotirmayee_or_edtech', 'debasish_or_narration']}
}
// The same place in another language's list: the first voices are women's, the second men's.
export const voiceLike = (locale, voice, from) => VOICES[locale].voices[Math.max(0, VOICES[from].voices.indexOf(voice))] || VOICES[locale].voices[0]
export const pickVoice = (locale, wanted) =>
  VOICES[locale].voices.includes(wanted) ? wanted : VOICES[locale].voices[0]

// True when the letters are mostly in the script that language is written in.
export function inScript(text, locale) {
  const letters = text.match(/\p{L}/gu) || []
  const own = text.match(new RegExp(`\\p{Script=${VOICES[locale].script}}`, 'gu')) || []
  const ownLetters = own.filter(c => /\p{L}/u.test(c))
  return letters.length > 0 && ownLetters.length / letters.length >= 0.7
}
