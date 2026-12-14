/**
 * Reduce the online-test question bank to exactly 5 categories x 80 questions.
 *
 *   node src/seeders/seedFinalCategories.js            -> dry run, prints the plan, changes nothing
 *   node src/seeders/seedFinalCategories.js --apply    -> backs up the old bank to backups/, then applies it
 *
 * Final categories: Reasoning & Aptitude, MERN Stack, Java Programming, DevOps, Elasticsearch.
 * Every category ends with 32 EASY + 32 MEDIUM + 16 HARD questions, 1 mark each.
 *
 * What happens to the old bank:
 *   - "Docker & Kubernetes" is renamed to "DevOps" (same _id), Java and Elasticsearch keep their 50 questions.
 *   - 20 React + 20 Node.js questions are MOVED into "MERN Stack" (8 easy / 8 medium / 4 hard from each).
 *   - JavaScript, React, Node.js, Database & SQL, DSA, System Design and TypeScript categories are removed.
 *   - Their questions are deleted, except questions that old test results point to. Those stay as inactive
 *     questions, so the answer review of old results still opens.
 * Re-running after a successful apply changes nothing.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import { TestCategory } from '../models/TestCategory.js';
import { Question } from '../models/Question.js';
import { TestResult } from '../models/TestResult.js';
import { reasoningQuestions } from './reasoningQuestions.js';
import { FINAL_CATEGORIES as C, mongoQuestions, expressQuestions, javaExtra, devopsExtra, elasticExtra } from './finalCategoriesData.js';

const APPLY = process.argv.includes('--apply');
const PER_CATEGORY = 80;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
const TARGET = { EASY: 32, MEDIUM: 32, HARD: 16 };
const MOVE = { EASY: 8, MEDIUM: 8, HARD: 4 }; // taken from React and from Node.js each

const log = (...a) => console.log(...a);
const withMarks = (list, categoryId) => list.map((x) => ({ ...x, categoryId, marks: 1, isActive: true }));

async function backup() {
  const dir = path.resolve('backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `question-bank-before-final5-${Date.now()}.json`);
  const data = { categories: await TestCategory.find().lean(), questions: await Question.find().lean() };
  fs.writeFileSync(file, JSON.stringify(data));
  log(`Backup written: ${file} (${data.categories.length} categories, ${data.questions.length} questions)`);
}

/** Make sure `categoryId` holds exactly PER_CATEGORY questions with the 32/32/16 mix, adding `extra` when short. */
async function topUp(category, extra) {
  const have = await Question.find({ categoryId: category._id }).select('text difficultyLevel').lean();
  const texts = new Set(have.map((x) => x.text));
  const fresh = extra.filter((x) => !texts.has(x.text));
  if (have.length + fresh.length > PER_CATEGORY) throw new Error(`${category.name}: would exceed ${PER_CATEGORY} questions`);
  if (APPLY && fresh.length) await Question.insertMany(withMarks(fresh, category._id));
  return { added: fresh.length, total: have.length + fresh.length };
}

async function main() {
  await connectDB();
  log(APPLY ? '== APPLY ==' : '== DRY RUN (nothing is changed; add --apply to run it) ==');
  const byName = Object.fromEntries((await TestCategory.find().lean()).map((c) => [c.name, c]));
  const need = ['Java Programming', 'Elasticsearch', 'React & Frontend Development', 'Node.js & Backend Development'];
  const missing = need.filter((n) => !byName[n]);
  const alreadyConverted = byName[C.devops.name] && byName[C.mern.name] && byName[C.reasoning.name];
  if (!alreadyConverted && missing.length) throw new Error(`Expected categories not found: ${missing.join(', ')}`);
  if (!byName['Docker & Kubernetes'] && !byName[C.devops.name]) throw new Error('Neither "Docker & Kubernetes" nor "DevOps" exists');

  if (APPLY && !alreadyConverted) await backup();

  const settings = { passingMarks: 35, totalMarks: PER_CATEGORY, duration: 90, isActive: true };

  // 1. categories
  const upsert = async (name, description, renameFrom) => {
    let cat = byName[name] || (renameFrom && byName[renameFrom]);
    if (!cat) {
      log(`+ create category "${name}"`);
      return APPLY ? (await TestCategory.create({ name, description, ...settings })).toObject() : { _id: new mongoose.Types.ObjectId(), name, description };
    }
    if (cat.name !== name) log(`~ rename "${cat.name}" -> "${name}"`);
    if (APPLY) cat = (await TestCategory.findByIdAndUpdate(cat._id, { name, description, ...settings }, { new: true }).lean());
    return cat;
  };
  const reasoning = await upsert(C.reasoning.name, C.reasoning.description);
  const mern = await upsert(C.mern.name, C.mern.description);
  const java = await upsert(C.java.name, C.java.description);
  const devops = await upsert(C.devops.name, C.devops.description, 'Docker & Kubernetes');
  const elastic = await upsert(C.elastic.name, C.elastic.description);

  // 2. move 20 React + 20 Node.js questions into MERN (only while MERN is not full yet)
  const mernHas = await Question.countDocuments({ categoryId: mern._id });
  const sources = [byName['React & Frontend Development'], byName['Node.js & Backend Development']].filter(Boolean);
  let moved = 0;
  if (mernHas === 0 && sources.length === 2) {
    for (const src of sources) {
      for (const d of DIFFICULTIES.filter((x) => MOVE[x])) {
        const ids = (await Question.find({ categoryId: src._id, difficultyLevel: d }).sort({ _id: 1 }).limit(MOVE[d]).select('_id').lean()).map((x) => x._id);
        if (ids.length !== MOVE[d]) throw new Error(`${src.name} has only ${ids.length} ${d} questions, need ${MOVE[d]}`);
        if (APPLY) await Question.updateMany({ _id: { $in: ids } }, { $set: { categoryId: mern._id, marks: 1 } });
        moved += ids.length;
      }
    }
  }
  log(`~ move ${moved} React/Node.js questions into "${mern.name}"`);

  // 3. add the new questions
  const plan = [
    [reasoning, reasoningQuestions],
    [mern, [...mongoQuestions, ...expressQuestions]],
    [java, javaExtra],
    [devops, devopsExtra],
    [elastic, elasticExtra],
  ];
  for (const [cat, extra] of plan) {
    // in a dry run MERN has not received its moved questions yet, so count them in
    const r = await topUp(cat, extra);
    log(`+ ${cat.name}: ${r.added} new questions`);
  }

  // 4. remove the other categories
  const keep = new Set([reasoning, mern, java, devops, elastic].map((c) => String(c._id)));
  const drop = (await TestCategory.find().lean()).filter((c) => !keep.has(String(c._id)));
  const usedByResults = new Set((await TestResult.find().select('answers.questionId').lean()).flatMap((r) => (r.answers || []).map((a) => String(a.questionId))));
  for (const cat of drop) {
    const qs = await Question.find({ categoryId: cat._id }).select('_id').lean();
    const keepIds = qs.filter((x) => usedByResults.has(String(x._id))).map((x) => x._id);
    const delIds = qs.filter((x) => !usedByResults.has(String(x._id))).map((x) => x._id);
    log(`- remove category "${cat.name}": delete ${delIds.length} questions, keep ${keepIds.length} (used by old results) as inactive`);
    if (APPLY) {
      await Question.deleteMany({ _id: { $in: delIds } });
      await Question.updateMany({ _id: { $in: keepIds } }, { $set: { isActive: false } });
      await TestCategory.findByIdAndDelete(cat._id);
    }
  }

  // 5. verify (only meaningful after --apply)
  if (APPLY) {
    log('\nVerification:');
    let ok = true;
    for (const cat of [reasoning, mern, java, devops, elastic]) {
      const rows = await Question.aggregate([{ $match: { categoryId: cat._id, isActive: true } }, { $group: { _id: '$difficultyLevel', n: { $sum: 1 } } }]);
      const got = Object.fromEntries(rows.map((r) => [r._id, r.n]));
      const total = Object.values(got).reduce((a, b) => a + b, 0);
      const good = total === PER_CATEGORY && DIFFICULTIES.every((d) => got[d] === TARGET[d]);
      ok = ok && good;
      log(`  ${good ? 'OK ' : 'BAD'} ${cat.name}: ${total} (EASY ${got.EASY || 0} / MEDIUM ${got.MEDIUM || 0} / HARD ${got.HARD || 0})`);
    }
    const cats = await TestCategory.countDocuments();
    const notOne = await Question.countDocuments({ marks: { $ne: 1 } });
    log(`  categories: ${cats} (expected 5), questions with marks != 1: ${notOne} (expected 0)`);
    if (!ok || cats !== 5 || notOne !== 0) process.exitCode = 1;
  }
}

main()
  .catch((err) => { console.error('Error:', err.message); process.exitCode = 1; })
  .finally(async () => { await mongoose.connection.close(); });
