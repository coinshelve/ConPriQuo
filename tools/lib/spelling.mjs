/**
 * The house style is American English. These patterns find the British spellings that
 * most often slip into copy. Two tests share them: tests/content.test.mjs reads the source
 * files, and tools/qa.mjs reads the rendered pages.
 */

const SPELLINGS =
  'colour\\w*|centre\\w*|behaviour\\w*|favour\\w*|labour|honour\\w*|neighbour\\w*|licence|catalogue\\w*|programme\\w*|judgement|travelling|cancelled|modelling|artefact\\w*|whilst|amongst|' +
  '(organis|optimis|customis|utilis|recognis|standardis|prioritis|summaris|minimis|maximis|specialis|digitis|modernis|synchronis|visualis|finalis|centralis|authoris|categoris|harmonis)(e|es|ed|ing|ation|ations)';

/** For source files. "enquiry" is left out because it is also a name in the code: the dialog's data and component. */
export const BRITISH_IN_SOURCE = new RegExp(`\\b(${SPELLINGS})\\b`, 'i');

/** For what a visitor can read, where "enquiry" and "ticked" are spellings too. Global, so every hit is listed. */
export const BRITISH_IN_TEXT = new RegExp(`\\b(${SPELLINGS}|enquir(y|ies)|ticked)\\b`, 'gi');
