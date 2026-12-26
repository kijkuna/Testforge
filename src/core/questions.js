import { parsePoints, decimal, special, structuredQuestion, formatOf, NMT } from './formats.js';
/**
 * Shared question parsing and validation for the built-in CSV importer and
 * extension API. Answer and option matching preserves capitalization because
 * capitalization can carry meaning (for example, stress marks in Ukrainian).
 */
export function exactText(value) {
  return String(value ?? '').normalize('NFC').trim();
}

export function normalizedQuestionText(value) {
  return exactText(value).toLowerCase();
}

/** Score one checked question on a 0–1 scale, rounded to tenths. */
export function scoreQuestionSelection(question, selectedValues) {
  const correct = [...new Set((question?.answers || []).map(exactText).filter(Boolean))];
  const selected = [...new Set((selectedValues || []).map(exactText).filter(Boolean))];
  if (!correct.length) return 0;
  if (question.type === 'input' && decimal(correct[0]) !== null)
    return Number(selected.length === 1 && decimal(selected[0]) === decimal(correct[0]));
  const selectedSet = new Set(selected);
  const correctSet = new Set(correct);
  if (selected.length === correct.length && selected.every((value) => correctSet.has(value))) return 1;
  if (question.type === 'matches') {
    const hits = correct.filter(pair => selectedSet.has(pair) && selected.filter(v => v.split(':')[0] === pair.split(':')[0]).length === 1);
    return hits.length / correct.length;
  }
  if (question?.type !== 'multiple_choice') return 0;
  const hits = selected.filter((value) => correctSet.has(value)).length;
  const misses = selected.filter((value) => !correctSet.has(value)).length;
  const raw = Math.max(0, hits - misses) / correct.length;
  return Math.min(1, Math.max(0, Math.round(raw * 10) / 10));
}

function uniqueValues(values) {
  const result = [];
  const seen = new Set();
  let removed = 0;
  for (const value of values) {
    const text = exactText(value);
    if (!text) continue;
    if (seen.has(text)) {
      removed += 1;
      continue;
    }
    seen.add(text);
    result.push(text);
  }
  return { values: result, removed };
}

function matchAnswersToOptions(answerValues, optionValues, label) {
  const answers = [];
  const warnings = [];
  for (const rawAnswer of answerValues) {
    const answer = exactText(rawAnswer);
    if (!answer) continue;

    let match = optionValues.find((option) => exactText(option) === answer);
    if (!match) {
      const caseInsensitiveMatches = optionValues.filter((option) => exactText(option).toLowerCase() === answer.toLowerCase());
      if (caseInsensitiveMatches.length === 1) {
        [match] = caseInsensitiveMatches;
        warnings.push(`${label}: answer capitalization was adjusted to match the option “${match}”.`);
      } else if (caseInsensitiveMatches.length > 1) {
        throw new Error(`${label}: answer “${answer}” matches more than one option when capitalization is ignored. Use the exact capitalization from the option list.`);
      } else {
        throw new Error(`${label}: correct answer “${answer}” is not present among the options.`);
      }
    }
    if (!answers.includes(match)) answers.push(match);
  }
  return { answers, warnings };
}

/**
 * Normalizes one question record. Exact duplicate option labels are collapsed
 * (first occurrence wins); labels that differ only by capitalization remain
 * separate. A case-insensitive answer fallback is allowed only when it is
 * unambiguous.
 */
export function createQuestionRecord(input, { label = 'Question' } = {}) {
  const type = exactText(input?.type).toLowerCase();
  const question = exactText(input?.question);
  const rawOptions = Array.isArray(input?.options)
    ? input.options
    : String(input?.options ?? '').split('|');
  const rawAnswers = Array.isArray(input?.answers)
    ? input.answers
    : String(input?.answer ?? '').split('|');

  if (!question) throw new Error(`${label}: question text is missing.`);
  if (special(type)) {
    try { return { question: structuredQuestion(type, question, rawOptions, rawAnswers), warnings: [] }; }
    catch (error) { throw new Error(label + ': ' + error.message); }
  }
  if (!['single_choice', 'multiple_choice'].includes(type)) {
    throw new Error(`${label}: unknown question type “${type || 'empty'}”. Use single_choice or multiple_choice.`);
  }

  const optionResult = uniqueValues(rawOptions);
  const answerResult = uniqueValues(rawAnswers);
  const options = optionResult.values;
  if (options.length < 2) throw new Error(`${label}: at least two distinct answer options are required.`);
  if (!answerResult.values.length) throw new Error(`${label}: no correct answer is defined.`);

  const matched = matchAnswersToOptions(answerResult.values, options, label);
  if (!matched.answers.length) throw new Error(`${label}: no correct answer is defined.`);
  if (type === 'single_choice' && matched.answers.length !== 1) {
    throw new Error(`${label}: single_choice questions must have exactly one correct answer.`);
  }

  const warnings = [...matched.warnings];
  if (optionResult.removed) warnings.push(`${label}: removed ${optionResult.removed} exact duplicate option(s).`);
  if (answerResult.removed) warnings.push(`${label}: removed ${answerResult.removed} repeated correct answer(s).`);

  return {
    question: { type, question, options, answers: matched.answers },
    warnings,
  };
}

function isEmptyRow(row) {
  return row.every((cell) => exactText(cell) === '');
}

function detectDelimiter(headerLine) {
  const candidates = [',', ';', '\t'];
  let best = ',';
  let bestCount = -1;
  for (const candidate of candidates) {
    let count = 0;
    let quoted = false;
    for (let index = 0; index < headerLine.length; index += 1) {
      const character = headerLine[index];
      if (character === '"') {
        if (quoted && headerLine[index + 1] === '"') index += 1;
        else quoted = !quoted;
      } else if (!quoted && character === candidate) {
        count += 1;
      }
    }
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let afterQuote = false;

  const pushField = () => {
    row.push(field);
    field = '';
    afterQuote = false;
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];

    if (inQuotes) {
      if (character === '"') {
        if (next === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === delimiter) {
      pushField();
      continue;
    }
    if (character === '\n' || character === '\r') {
      if (character === '\r' && next === '\n') index += 1;
      pushRow();
      continue;
    }
    if (character === '"' && field.trim() === '' && !afterQuote) {
      field = '';
      inQuotes = true;
      continue;
    }
    if (afterQuote && character.trim() === '') continue;
    field += character;
    afterQuote = false;
  }

  if (inQuotes) throw new Error('A quoted CSV field was not closed. Check the file format.');
  if (field.length || row.length || afterQuote) pushRow();
  return rows;
}

function splitMarkdownRow(line) {
  const cells = [];
  let cell = '';
  let escaped = false;
  let value = line.trim();
  if (value.startsWith('|')) value = value.slice(1);
  if (value.endsWith('|') && !value.endsWith('\\|')) value = value.slice(0, -1);
  for (const character of value) {
    if (escaped) {
      cell += character === '|' ? character : '\\' + character;
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === '|') {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += character;
    }
  }
  if (escaped) cell += '\\';
  cells.push(cell.trim());
  return cells;
}

function parseMarkdownTable(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)) {
    if (!line.includes('|')) continue;
    const cells = splitMarkdownRow(line);
    if (cells.every((cell) => /^:?-{3,}:?$/.test(cell))) continue;
    rows.push(cells);
  }
  return rows;
}

function parseRows(text) {
  const clean = String(text ?? '').replace(/^\uFEFF/, '').trim();
  if (!clean) throw new Error('The file is empty. Add a header row and at least one question.');
  const firstLine = clean.split(/\r?\n/, 1)[0].trim();
  if (firstLine.startsWith('|') && firstLine.includes('|')) return parseMarkdownTable(clean);
  return parseDelimited(clean, detectDelimiter(firstLine));
}

/** Parse a CSV/TSV/semicolon-delimited or Markdown-table test file. */
export function parseQuestionCsv(rawText, { inferTypes = false } = {}) {
  const rows = parseRows(rawText).filter((row) => !isEmptyRow(row));
  if (rows.length < 2) throw new Error('No questions were found. The file needs a header row and at least one question.');

  const headers = rows[0].map((value) => exactText(value).replace(/^\uFEFF/, '').toLowerCase());
  const positions = {};
  for (const name of ['type', 'question', 'options', 'answer']) {
    positions[name] = headers.indexOf(name);
    if (name === 'type' && inferTypes) continue;
    if (positions[name] < 0) throw new Error(`Missing column “${name}”. Required columns: type, question, options, answer.`);
  }

  const column = name => {
    const index = headers.indexOf(name);
    return index < 0 ? [] : [...new Set(rows.slice(1).map(row => exactText(row[index])).filter(Boolean))];
  };
  const subjects = column('subject');
  const formats = column('format');
  if (subjects.length > 1 || formats.length > 1) throw new Error('Use one subject and format per CSV.');
  const subject = subjects[0] || '';
  const declared = formats[0] || '';
  if (declared && !/^(default|nmt)( format)?$/i.test(declared)) throw new Error('Unknown CSV format.');
  const questions = [];
  const warnings = [];
  const skippedRows = [];
  rows.slice(1).forEach((row, index) => {
    const rowNumber = index + 2;
    const get = (name) => String(row[positions[name]] ?? '').trim();
    const options = get('options').split('|');
    const answers = get('answer').split('|');
    try {
      let type = get('type').toLowerCase();
      if (row.length > headers.length && type === 'input') throw new Error('Quote decimal commas, e.g. "4,5".');
      if (inferTypes && !special(type) && !['single_choice', 'multiple_choice'].includes(type)) {
        type = new Set(answers.map(exactText).filter(Boolean)).size > 1 ? 'multiple_choice' : 'single_choice';
        warnings.push(`Row ${rowNumber}: inferred ${type}.`);
      }
      const result = createQuestionRecord({
        type,
        question: get('question'),
        options,
        answers,
      }, { label: `Row ${rowNumber}` });
      const weight = parsePoints(row[headers.indexOf('points')]);
      if (weight !== undefined) result.question.points = weight;
      questions.push(result.question);
      warnings.push(...result.warnings);
    } catch (error) {
      skippedRows.push({ row: rowNumber, message: error instanceof Error ? error.message : String(error) });
    }
  });

  if (!questions.length) {
    const details = skippedRows.slice(0, 5).map((item) => item.message).join(' ');
    throw new Error(`No valid questions were found. ${details}`.trim());
  }

  const format = subject || /^nmt/i.test(declared) ? NMT : formatOf(questions);
  if (format === NMT) questions.forEach(q => Object.assign(q, { format, subject }));
  return { format, subject, questions, warnings, skippedRows, sourceRows: rows.length - 1 };
}
