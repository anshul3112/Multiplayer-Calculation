const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const supportedOperations = [
  "addition",
  "subtraction",
  "multiplication",
  "division",
  "fraction",
  "square",
  "cube",
  "squareRoot",
  "cubeRoot",
  "mixed",
];

const mixableOperations = supportedOperations.filter((op) => op !== "mixed");

const gcd = (a, b) => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
};

const perfectSquareInRange = (min, max) => {
  const lowRoot = Math.ceil(Math.sqrt(Math.max(0, min)));
  const highRoot = Math.floor(Math.sqrt(Math.max(0, max)));
  const root = randInt(lowRoot, Math.max(lowRoot, highRoot));
  return root * root;
};

const perfectCubeInRange = (min, max) => {
  const lowRoot = Math.ceil(Math.cbrt(Math.max(0, min)));
  const highRoot = Math.floor(Math.cbrt(Math.max(0, max)));
  const root = randInt(lowRoot, Math.max(lowRoot, highRoot));
  return root * root * root;
};

const buildQuestion = (operation, min, max) => {
  const safeMin = Math.min(min, max);
  const safeMax = Math.max(min, max);

  if (operation === "addition") {
    const a = randInt(safeMin, safeMax);
    const b = randInt(safeMin, safeMax);
    return { prompt: `${a} + ${b} = ?`, correctAnswer: String(a + b) };
  }

  if (operation === "subtraction") {
    const a = randInt(safeMin, safeMax);
    const b = randInt(safeMin, safeMax);
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    return { prompt: `${big} - ${small} = ?`, correctAnswer: String(big - small) };
  }

  if (operation === "multiplication") {
    const a = randInt(safeMin, safeMax);
    const b = randInt(safeMin, safeMax);
    return { prompt: `${a} × ${b} = ?`, correctAnswer: String(a * b) };
  }

  if (operation === "division") {
    const divisor = randInt(Math.max(1, safeMin), Math.max(1, safeMax));
    const quotient = randInt(Math.max(1, safeMin), Math.max(1, safeMax));
    const dividend = divisor * quotient;
    return { prompt: `${dividend} ÷ ${divisor} = ?`, correctAnswer: String(quotient) };
  }

  if (operation === "fraction") {
    const numerator = randInt(Math.max(1, safeMin), Math.max(1, safeMax));
    const denominator = randInt(Math.max(1, safeMin), Math.max(1, safeMax));
    const g = gcd(numerator, denominator);
    return {
      prompt: `Simplify ${numerator}/${denominator}`,
      correctAnswer: `${Math.trunc(numerator / g)}/${Math.trunc(denominator / g)}`,
    };
  }

  if (operation === "square") {
    const a = randInt(safeMin, safeMax);
    return { prompt: `${a}² = ?`, correctAnswer: String(a * a) };
  }

  if (operation === "cube") {
    const a = randInt(safeMin, safeMax);
    return { prompt: `${a}³ = ?`, correctAnswer: String(a * a * a) };
  }

  if (operation === "squareRoot") {
    const n = perfectSquareInRange(safeMin, safeMax);
    return { prompt: `√${n} = ?`, correctAnswer: String(Math.sqrt(n)) };
  }

  if (operation === "cubeRoot") {
    const n = perfectCubeInRange(safeMin, safeMax);
    return { prompt: `∛${n} = ?`, correctAnswer: String(Math.cbrt(n)) };
  }

  throw new Error("Unsupported operation");
};

const shuffle = (items) => {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const toQuestionRecord = (operation, generated) => ({
  operation,
  prompt: generated.prompt,
  correctAnswer: generated.correctAnswer,
  userAnswer: null,
  status: "pending",
  timeSpentMs: 0,
});

export const generateQuestions = ({ operation, min, max, totalQuestions, selectedOperations = [] }) => {
  if (!supportedOperations.includes(operation)) {
    throw new Error("Unsupported operation");
  }

  const safeTotalQuestions = Math.max(1, Number(totalQuestions) || 1);

  if (operation !== "mixed") {
    const questions = [];
    for (let i = 0; i < safeTotalQuestions; i += 1) {
      const generated = buildQuestion(operation, min, max);
      questions.push(toQuestionRecord(operation, generated));
    }
    return questions;
  }

  const uniqueSelected = [...new Set(selectedOperations)].filter((op) => mixableOperations.includes(op));
  const activeMixedOperations = uniqueSelected.length
    ? uniqueSelected
    : ["addition", "subtraction", "multiplication"];

  const baseCount = Math.floor(safeTotalQuestions / activeMixedOperations.length);
  const remainder = safeTotalQuestions % activeMixedOperations.length;

  const questions = [];

  activeMixedOperations.forEach((op, index) => {
    const countForOperation = baseCount + (index === activeMixedOperations.length - 1 ? remainder : 0);

    for (let i = 0; i < countForOperation; i += 1) {
      const generated = buildQuestion(op, min, max);
      questions.push(toQuestionRecord(op, generated));
    }
  });

  return shuffle(questions);
};
