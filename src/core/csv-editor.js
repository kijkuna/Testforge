import { parsePoints, formatOf, DEFAULT, special } from './formats.js';
import { parseQuestionCsv, normalizedQuestionText, exactText, createQuestionRecord } from './questions.js';

export function parseEditableCsv(source, options) {
  const result = parseQuestionCsv(source, options);
  return { ...result, rows: result.questions.map((question) => ({
    ...question,
    options: [...question.options],
    answers: [...question.answers],
  })) };
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function serializeQuestionsToCsv(rows) {
  const format = formatOf(rows || []);
  const metadata = format !== DEFAULT || rows?.some(row => row.subject || row.points);
  const lines = ['type,question,options,answer' + (metadata ? ',format,subject,points' : '')];
  for (const row of rows || []) {
    lines.push([
      row.type,
      row.question,
      Array.isArray(row.options) ? row.options.join('|') : row.options,
      Array.isArray(row.answers) ? row.answers.join('|') : row.answers,
      ...(metadata ? [format, row.subject || '', row.points ?? ''] : []),
    ].map(csvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function normalizeEditableRows(rows) {
  return (rows || []).map((row, index) => {
    const { question } = createQuestionRecord({
      type: row.type,
      question: row.question,
      options: Array.isArray(row.options) ? row.options : String(row.options || '').split('|'),
      answers: Array.isArray(row.answers) ? row.answers : String(row.answers || '').split('|'),
    }, { label: `Row ${index + 2}` });
    if (row.format) Object.assign(question, { format: row.format, subject: row.subject });
    const points = parsePoints(row.points);
    if (points !== undefined) question.points = points;
    return question;
  });
}

export function removeDuplicateQuestions(rows) {
  const seen = new Set();
  const unique = [];
  for (const row of rows || []) {
    const key = normalizedQuestionText(row.question);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }
  return { rows: unique, removed: (rows || []).length - unique.length };
}

export function shuffleQuestions(rows, random = Math.random) {
  const result = [...(rows || [])];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

/** Spread single/multiple correct answers across A–H while preserving each option's answer identity. */
export function balanceCorrectAnswers(rows, random = Math.random) {
  const counts = Array(8).fill(0);
  const shuffle = (items) => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  return (rows || []).map((row) => {
    if (special(row.type)) return row;
    const answers = new Set((row.answers || []).map(exactText));
    const correct = shuffle(row.options.filter((option) => answers.has(exactText(option))));
    const distractors = shuffle(row.options.filter((option) => !answers.has(exactText(option))));
    const slots = shuffle(Array.from({ length: Math.min(8, row.options.length) }, (_, index) => index))
      .sort((a, b) => counts[a] - counts[b]);
    const positions = slots.slice(0, Math.min(correct.length, slots.length));
    positions.forEach((position) => { counts[position] += 1; });
    const options = Array(row.options.length);
    positions.forEach((position, index) => { options[position] = correct[index]; });
    let nextDistractor = 0;
    for (let index = 0; index < options.length; index += 1) {
      if (options[index] === undefined) options[index] = distractors[nextDistractor++];
    }
    return { ...row, options, answers: correct };
  });
}
