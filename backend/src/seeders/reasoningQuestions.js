/**
 * Reasoning & Aptitude question bank: 80 questions = 32 EASY + 32 MEDIUM + 16 HARD, 1 mark each.
 * 40 quantitative questions whose answers are COMPUTED here (so they cannot be mistyped)
 * and 40 logical / verbal reasoning questions.
 * Option order is shuffled with a fixed seed, so reseeding gives the same paper every time.
 */

// â”€â”€ tiny seeded random generator (mulberry32) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let seed = 20240607;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const build = (text, correct, wrong, difficultyLevel, explanation) => {
  const all = shuffle([correct, ...wrong]);
  if (new Set(all).size !== 4) throw new Error(`Options must be 4 different values: ${text} -> ${all}`);
  return {
    text,
    options: all.map((o) => ({ text: o, isCorrect: o === correct })),
    difficultyLevel,
    marks: 1,
    isActive: true,
    explanation,
  };
};

/** Fixed-index version for hand-written reasoning questions (options in the order given). */
const pick = (text, options, correctIndex, difficultyLevel, explanation) => build(text, options[correctIndex], options.filter((_, i) => i !== correctIndex), difficultyLevel, explanation);

/** Numeric question: three wrong answers are derived from the right one. */
const num = (text, answer, difficultyLevel, explanation, { unit = null, fmt = (v) => String(v) } = {}) => {
  const step = unit ?? Math.max(1, Math.round(Math.abs(answer) / 8));
  const candidates = [answer + step, answer - step, answer + 2 * step, answer - 2 * step, answer + 3 * step, answer * 2, answer + 5 * step];
  const wrong = [];
  for (const c of candidates) {
    const v = Math.round(c * 100) / 100;
    if (v !== answer && v > 0 && !wrong.includes(v)) wrong.push(v);
    if (wrong.length === 3) break;
  }
  return build(text, fmt(answer), wrong.map(fmt), difficultyLevel, explanation);
};

const pct = (v) => `${v}%`;
const rs = (v) => `â‚¹${v.toLocaleString('en-IN')}`;
const kmph = (v) => `${v} km/h`;
const days = (v) => `${v} days`;
const secs = (v) => `${v} seconds`;
const E = 'EASY', M = 'MEDIUM', H = 'HARD';

// â”€â”€ helpers that compute the answer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const shiftWord = (w, k) => [...w].map((c) => String.fromCharCode(((c.charCodeAt(0) - 65 + k + 26) % 26) + 65)).join('');
const clockAngle = (h, m) => { const a = Math.abs(30 * (h % 12) + 0.5 * m - 6 * m); return a > 180 ? 360 - a : a; };
const together = (x, y) => (x * y) / (x + y);
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));

// â”€â”€ QUANTITATIVE: EASY (16) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const quantEasy = [
  num('What is 20% of 350?', 0.2 * 350, E, '20% of 350 = 350 Ã— 20 / 100 = 70.'),
  num('What is 15% of 240?', 0.15 * 240, E, '15% of 240 = 240 Ã— 15 / 100 = 36.', { unit: 4 }),
  num('What is 25% of 480?', 0.25 * 480, E, '25% of 480 = 480 / 4 = 120.', { unit: 10 }),
  num('What is 35% of 200?', 0.35 * 200, E, '35% of 200 = 200 Ã— 35 / 100 = 70.', { unit: 5 }),
  num('What is the average of 12, 18, 25, 30 and 35?', (12 + 18 + 25 + 30 + 35) / 5, E, 'Sum = 120, and 120 / 5 = 24.', { unit: 2 }),
  num('What is the average of 40, 50 and 60?', (40 + 50 + 60) / 3, E, 'Sum = 150, and 150 / 3 = 50.', { unit: 5 }),
  num('Find the next number: 4, 9, 14, 19, ?', 19 + 5, E, 'The series adds 5 each time.', { unit: 1 }),
  num('Find the next number: 100, 93, 86, 79, ?', 79 - 7, E, 'The series subtracts 7 each time.', { unit: 1 }),
  num('Find the next number: 11, 22, 33, 44, ?', 44 + 11, E, 'Multiples of 11.', { unit: 1 }),
  num('What is the simple interest on â‚¹8,000 at 6% per annum for 2 years?', (8000 * 6 * 2) / 100, E, 'SI = P Ã— R Ã— T / 100 = 8000 Ã— 6 Ã— 2 / 100 = â‚¹960.', { unit: 120, fmt: rs }),
  num('What is the simple interest on â‚¹2,500 at 10% per annum for 4 years?', (2500 * 10 * 4) / 100, E, 'SI = 2500 Ã— 10 Ã— 4 / 100 = â‚¹1,000.', { unit: 100, fmt: rs }),
  num('An article bought for â‚¹400 is sold for â‚¹500. What is the profit percentage?', ((500 - 400) / 400) * 100, E, 'Profit = 100; 100 / 400 Ã— 100 = 25%.', { unit: 5, fmt: pct }),
  num('An article bought for â‚¹250 is sold for â‚¹300. What is the profit percentage?', ((300 - 250) / 250) * 100, E, 'Profit = 50; 50 / 250 Ã— 100 = 20%.', { unit: 5, fmt: pct }),
  num('A car travels at 60 km/h for 3.5 hours. How far does it go (in km)?', 60 * 3.5, E, 'Distance = speed Ã— time = 60 Ã— 3.5 = 210 km.', { unit: 15 }),
  num('A cyclist covers 150 km in 2.5 hours. What is the average speed?', 150 / 2.5, E, 'Speed = distance / time = 150 / 2.5 = 60 km/h.', { unit: 5, fmt: kmph }),
  num('Divide â‚¹250 in the ratio 2 : 3. What is the larger share (in â‚¹)?', (250 * 3) / 5, E, 'Total parts = 5; larger share = 250 Ã— 3 / 5 = â‚¹150.', { unit: 25, fmt: rs }),
];

// â”€â”€ QUANTITATIVE: MEDIUM (16) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const quantMedium = [
  num('A can finish a job in 12 days and B in 24 days. Working together, in how many days will they finish it?', together(12, 24), M, '1/12 + 1/24 = 3/24 = 1/8, so 8 days.', { unit: 1, fmt: days }),
  num('A can finish a job in 10 days and B in 15 days. Working together, in how many days will they finish it?', together(10, 15), M, '1/10 + 1/15 = 5/30 = 1/6, so 6 days.', { unit: 1, fmt: days }),
  num('A can finish a job in 20 days and B in 30 days. Working together, in how many days will they finish it?', together(20, 30), M, '1/20 + 1/30 = 5/60 = 1/12, so 12 days.', { unit: 2, fmt: days }),
  num('Find the next number: 3, 6, 12, 24, ?', 24 * 2, M, 'Each term is double the previous one.', { unit: 6 }),
  num('Find the next number: 2, 6, 18, 54, ?', 54 * 3, M, 'Each term is three times the previous one.', { unit: 18 }),
  num('A shirt marked â‚¹1,000 gets successive discounts of 20% and 10%. What is the final price?', 1000 * 0.8 * 0.9, M, '1000 Ã— 0.8 = 800; 800 Ã— 0.9 = â‚¹720.', { unit: 40, fmt: rs }),
  num('Successive discounts of 10% and 10% are given on â‚¹2,000. What is the final price?', 2000 * 0.9 * 0.9, M, '2000 Ã— 0.9 Ã— 0.9 = â‚¹1,620.', { unit: 60, fmt: rs }),
  num('What is the compound interest on â‚¹10,000 at 10% per annum for 2 years?', 10000 * 1.1 * 1.1 - 10000, M, 'Amount = 10000 Ã— 1.1Â² = 12100, so CI = â‚¹2,100.', { unit: 200, fmt: rs }),
  num('What is the compound interest on â‚¹5,000 at 20% per annum for 2 years?', 5000 * 1.2 * 1.2 - 5000, M, 'Amount = 5000 Ã— 1.44 = 7200, so CI = â‚¹2,200.', { unit: 200, fmt: rs }),
  num('The average age of 5 people is 30 years. A sixth person aged 42 joins. What is the new average age?', (5 * 30 + 42) / 6, M, 'Total = 150 + 42 = 192; 192 / 6 = 32.', { unit: 2 }),
  num('The average of 4 numbers is 25. A fifth number, 35, is added. What is the new average?', (4 * 25 + 35) / 5, M, 'Total = 100 + 35 = 135; 135 / 5 = 27.', { unit: 2 }),
  num('A 120 m long train crosses a pole in 6 seconds. What is its speed?', (120 / 6) * 3.6, M, 'Speed = 20 m/s = 20 Ã— 18/5 = 72 km/h.', { unit: 6, fmt: kmph }),
  num('A 150 m long train crosses a pole in 10 seconds. What is its speed?', (150 / 10) * 3.6, M, 'Speed = 15 m/s = 15 Ã— 18/5 = 54 km/h.', { unit: 6, fmt: kmph }),
  pick('A price is increased by 20% and then decreased by 20%. What is the net change?', ['4% decrease', '4% increase', 'No change', '2% decrease'], 0, M, '1.2 Ã— 0.8 = 0.96, so the price is 4% lower.'),
  pick('A number is increased by 25% and then decreased by 20%. What is the net change?', ['No change', '5% increase', '5% decrease', '10% increase'], 0, M, '1.25 Ã— 0.8 = 1.00.'),
  num('A : B = 2 : 3 and B : C = 4 : 5. If A + B + C = 175, what is A + C?', ((8 + 15) / 35) * 175, M, 'A : B : C = 8 : 12 : 15 (total 35 parts, 5 per part). A + C = 23 Ã— 5 = 115.', { unit: 10 }),
];

// â”€â”€ QUANTITATIVE: HARD (8) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const quantHard = [
  num('A, B and C can finish a job alone in 12, 15 and 20 days. Working together, in how many days will they finish it?', 1 / (1 / 12 + 1 / 15 + 1 / 20), H, '1/12 + 1/15 + 1/20 = 12/60 = 1/5, so 5 days.', { unit: 1, fmt: days }),
  num('A can finish a job in 10 days and B in 15 days. They work together for 4 days and then A leaves. In how many more days does B finish the job?', (1 - 4 * (1 / 10 + 1 / 15)) * 15, H, 'In 4 days they do 4/6 = 2/3 of the job. 1/3 is left; B needs 15 Ã— 1/3 = 5 days.', { unit: 1, fmt: days }),
  num('What is the difference between compound interest and simple interest on â‚¹8,000 at 5% per annum for 2 years?', 8000 * 0.05 * 0.05, H, 'Difference for 2 years = P Ã— (R/100)Â² = 8000 Ã— 0.0025 = â‚¹20.', { unit: 10, fmt: rs }),
  num('Two trains of length 100 m and 150 m run towards each other at 54 km/h and 36 km/h. After how many seconds do they cross each other?', 250 / ((54 + 36) / 3.6), H, 'Relative speed = 90 km/h = 25 m/s. Distance = 250 m, so time = 10 s.', { unit: 2, fmt: secs }),
  num('A 200 m long train crosses a 300 m long platform in 25 seconds. What is the speed of the train?', ((200 + 300) / 25) * 3.6, H, 'Distance = 500 m in 25 s = 20 m/s = 72 km/h.', { unit: 6, fmt: kmph }),
  num('A boat goes 45 km downstream and returns upstream. Its speed in still water is 12 km/h and the stream flows at 3 km/h. How many hours does the whole trip take?', 45 / 15 + 45 / 9, H, 'Downstream 45 / 15 = 3 h; upstream 45 / 9 = 5 h. Total 8 h.', { unit: 1, fmt: (v) => `${v} hours` }),
  num('A boat takes 8 km/h upstream and 12 km/h downstream. What is the speed of the stream?', (12 - 8) / 2, H, 'Stream speed = (downstream âˆ’ upstream) / 2 = 2 km/h.', { unit: 1, fmt: kmph }),
  num('In how many different ways can the letters of the word BANANA be arranged?', fact(6) / (fact(3) * fact(2)), H, '6! / (3! Ã— 2!) = 720 / 12 = 60.', { unit: 6 }),
];

// â”€â”€ LOGICAL / VERBAL REASONING: EASY (16) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const reasonEasy = [
  pick('Find the next letter: A, C, E, G, ?', ['I', 'H', 'J', 'K'], 0, E, 'Letters skip one each time: A, C, E, G, I.'),
  pick('Find the next letter: Z, X, V, T, ?', ['R', 'S', 'Q', 'P'], 0, E, 'Letters go back two each time.'),
  pick('Which one is the odd one out among the fruits and vegetables?', ['Apple', 'Mango', 'Potato', 'Banana'], 2, E, 'Potato is a vegetable; the others are fruits.'),
  pick('Which one is the odd one out among the shapes?', ['Square', 'Circle', 'Triangle', 'Cube'], 3, E, 'Cube is a 3D solid; the others are flat shapes.'),
  pick('Which number is the odd one out? 2, 3, 5, 9, 11', ['9', '2', '5', '11'], 0, E, '9 is not a prime number.'),
  pick('Doctor : Hospital :: Teacher : ?', ['School', 'Book', 'Student', 'Class'], 0, E, 'A doctor works in a hospital; a teacher works in a school.'),
  pick('Bird : Fly :: Fish : ?', ['Swim', 'Water', 'Walk', 'Sea'], 0, E, 'A bird flies; a fish swims.'),
  pick('Day : Night :: Hot : ?', ['Cold', 'Warm', 'Sun', 'Fire'], 0, E, 'Opposites.'),
  pick(`If CAT is written as ${shiftWord('CAT', 1)}, how is DOG written in the same code?`, [shiftWord('DOG', 1), shiftWord('DOG', 2), shiftWord('DOG', -1), 'GOD'], 0, E, 'Each letter moves one step forward in the alphabet.'),
  pick('If A = 1, B = 2, C = 3 and so on, what is the value of the word BAD?', ['7', '6', '8', '9'], 0, E, 'B + A + D = 2 + 1 + 4 = 7.'),
  pick('A man walks 5 km north and then 5 km back south. How far is he from the starting point?', ['0 km', '5 km', '10 km', '2.5 km'], 0, E, 'He returns to where he started.'),
  pick('Ravi ranks 7th from the top in a class of 30. What is his rank from the bottom?', ['24th', '23rd', '25th', '22nd'], 0, E, 'Rank from bottom = 30 âˆ’ 7 + 1 = 24.'),
  pick('Today is Monday. What day will it be after 10 days?', ['Thursday', 'Wednesday', 'Friday', 'Tuesday'], 0, E, '10 = 7 + 3, so three days after Monday is Thursday.'),
  pick('If the 5th of a month is a Wednesday, what day is the 12th of that month?', ['Wednesday', 'Thursday', 'Tuesday', 'Friday'], 0, E, '7 days later is the same weekday.'),
  pick('"My mother\'s brother" is my ________.', ['Maternal uncle', 'Paternal uncle', 'Cousin', 'Nephew'], 0, E, 'The brother of your mother is your maternal uncle.'),
  pick('What is the position of the letter M from the end of the English alphabet?', ['14th', '13th', '12th', '15th'], 0, E, 'M is 13th from the start, so 26 âˆ’ 13 + 1 = 14th from the end.'),
];

// â”€â”€ LOGICAL / VERBAL REASONING: MEDIUM (16) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const reasonMedium = [
  pick('Statements: All cats are animals. All animals are living beings.\nConclusion: All cats are living beings.', ['Definitely true', 'Definitely false', 'Cannot be determined', 'Only some cats are living beings'], 0, M, 'Chain of "all" statements: cats âŠ‚ animals âŠ‚ living beings.'),
  pick('Statements: Some pens are books. All books are papers.\nWhich conclusion follows?', ['Some pens are papers', 'All pens are papers', 'No pen is a paper', 'All papers are books'], 0, M, 'The pens that are books are also papers.'),
  pick('Statements: No fish is a bird. Some birds are blue.\nWhich conclusion follows?', ['Some blue things are not fish', 'All blue things are birds', 'Some fish are blue', 'No blue thing is a bird'], 0, M, 'Those blue birds cannot be fish.'),
  pick(`If CODE is written as ${shiftWord('CODE', 2)}, how is BAKE written in the same code?`, [shiftWord('BAKE', 2), shiftWord('BAKE', 1), shiftWord('BAKE', -2), shiftWord('BAKE', 3)], 0, M, 'Each letter moves two steps forward.'),
  pick('If MANGO is written as OGNAM, how is APPLE written in the same code?', ['ELPPA', 'ELPAP', 'APPEL', 'PPALE'], 0, M, 'The word is written in reverse.'),
  pick(`If PAINT is written as ${shiftWord('PAINT', 1)}, how is BRUSH written in the same code?`, [shiftWord('BRUSH', 1), shiftWord('BRUSH', 2), shiftWord('BRUSH', -1), 'HSURB'], 0, M, 'Each letter moves one step forward.'),
  pick('A man walks 3 km east and then 4 km north. How far is he from the starting point?', ['5 km', '7 km', '6 km', '4 km'], 0, M, 'Pythagoras: âˆš(3Â² + 4Â²) = 5.'),
  pick('Facing north, Ria turns right, then right again, then left. Which direction is she facing now?', ['East', 'West', 'North', 'South'], 0, M, 'North â†’ right â†’ East â†’ right â†’ South â†’ left â†’ East.'),
  pick('A is the sister of B. C is the mother of B. D is the father of C. How is A related to D?', ['Granddaughter', 'Daughter', 'Niece', 'Sister'], 0, M, 'A and B are children of C, and D is C\'s father, so A is D\'s granddaughter.'),
  pick('Pointing to a photograph, Raj says, "She is the daughter of my grandfather\'s only son." How is she related to Raj?', ['Sister', 'Cousin', 'Mother', 'Aunt'], 0, M, 'The grandfather\'s only son is Raj\'s father, and his daughter is Raj\'s sister.'),
  pick('In a row of 25 students, Amit is 10th from the left. What is his position from the right?', ['16th', '15th', '14th', '17th'], 0, M, '25 âˆ’ 10 + 1 = 16.'),
  pick('Ram is taller than Shyam. Shyam is taller than Mohan. Who is the shortest?', ['Mohan', 'Shyam', 'Ram', 'Cannot be determined'], 0, M, 'Ram > Shyam > Mohan.'),
  pick('What is the angle between the hands of a clock at 3:40?', [`${clockAngle(3, 40)}Â°`, '120Â°', '140Â°', '110Â°'], 0, M, 'Hour hand: 3 Ã— 30 + 40 Ã— 0.5 = 110Â°. Minute hand: 40 Ã— 6 = 240Â°. Difference = 130Â°.'),
  pick('What is the angle between the hands of a clock at 2:20?', [`${clockAngle(2, 20)}Â°`, '40Â°', '60Â°', '70Â°'], 0, M, 'Hour hand: 60 + 10 = 70Â°. Minute hand: 120Â°. Difference = 50Â°.'),
  pick('Five friends sit in a row. P is to the left of Q but to the right of R. S is to the right of Q. T is at the extreme right. Who sits in the middle?', ['Q', 'P', 'S', 'R'], 0, M, 'The order from left to right is R, P, Q, S, T.'),
  pick('3 : 27 :: 4 : ?', ['64', '48', '16', '81'], 0, M, 'The second number is the cube of the first: 4Â³ = 64.'),
];

// â”€â”€ LOGICAL / VERBAL REASONING: HARD (8) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const reasonHard = [
  pick('Statements: All A are B. Some B are C. No C is D.\nConclusions: I. Some A are C. II. Some B are not D. III. No A is D.', ['Only II follows', 'Only I follows', 'I and III follow', 'All follow'], 0, H, 'Some B are C and no C is D, so those B are not D (II). I and III are not certain.'),
  pick('Statements: Some doctors are teachers. All teachers are singers. No singer is a dancer.\nConclusions: I. Some doctors are not dancers. II. Some singers are doctors. III. All singers are teachers.', ['I and II follow', 'Only I follows', 'II and III follow', 'All follow'], 0, H, 'Doctors who are teachers are singers, so they are not dancers (I) and some singers are doctors (II). III is not implied.'),
  pick('What is the angle between the hands of a clock at 7:20?', [`${clockAngle(7, 20)}Â°`, '90Â°', '110Â°', '120Â°'], 0, H, 'Hour hand: 210 + 10 = 220Â°. Minute hand: 120Â°. Difference = 100Â°.'),
  pick('P is the brother of Q. Q is the mother of R. R is the sister of S. How is S related to P?', ['Nephew or niece', 'Son', 'Brother', 'Cousin'], 0, H, 'Q\'s children R and S are P\'s sister\'s children, so S is P\'s nephew or niece.'),
  pick('A man walks 10 m east, then 10 m south, then 5 m west, then 10 m north. How far and in which direction is he from the start?', ['5 m East', '5 m West', '10 m East', '15 m East'], 0, H, 'North-south movement cancels out; east-west gives 10 âˆ’ 5 = 5 m east.'),
  pick('A father is three times as old as his son. After 12 years he will be twice as old as his son. What is the father\'s present age?', ['36 years', '30 years', '42 years', '39 years'], 0, H, 'Let son = x. 3x + 12 = 2(x + 12), so x = 12 and the father is 36.'),
  pick('At a party, each of 8 people shakes hands once with every other person. How many handshakes take place?', ['28', '56', '64', '36'], 0, H, '8 Ã— 7 / 2 = 28.'),
  pick('A 3 Ã— 3 Ã— 3 cube is painted on all faces and cut into 27 small cubes. How many small cubes have exactly one face painted?', ['6', '8', '12', '1'], 0, H, 'One cube in the centre of each of the 6 faces.'),
];

const all = [...quantEasy, ...reasonEasy, ...quantMedium, ...reasonMedium, ...quantHard, ...reasonHard];

export const reasoningQuestions = all;

// Fail loudly if the bank is ever edited into a wrong shape
const count = (d) => all.filter((q) => q.difficultyLevel === d).length;
if (all.length !== 80 || count(E) !== 32 || count(M) !== 32 || count(H) !== 16) {
  throw new Error(`Reasoning bank must be 80 = 32/32/16, got ${all.length} = ${count(E)}/${count(M)}/${count(H)}`);
}
if (new Set(all.map((q) => q.text)).size !== all.length) {
  const seen = new Set(); const dupes = all.filter((q) => (seen.has(q.text) ? true : (seen.add(q.text), false))).map((q) => q.text);
  throw new Error(`Duplicate question text: ${dupes.join(' | ')}`);
}
