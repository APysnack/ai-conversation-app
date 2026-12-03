export const POST_GAME_SURVEY_FIELDS = [
  'enjoyment',
  'connection',
  'disclosureComfort',
  'perceivedUnderstanding',
  'interactionAgain',
];

export function isValidRating(value) {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

export function hasSubmittedPostGameSurvey(survey) {
  if (!survey) return false;

  return POST_GAME_SURVEY_FIELDS.every((field) => isValidRating(survey[field]));
}
