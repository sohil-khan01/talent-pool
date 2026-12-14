/**
 * Seed New Categories + Fix all marks to 1
 * Run: node src/seeders/seedNewCategories.js
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import { TestCategory } from '../models/TestCategory.js';
import { Question } from '../models/Question.js';
import { newCategories, newQuestionsByCategory } from './newCategoriesData.js';

async function seed() {
  try {
    console.log('🔌 Connecting to database...');
    await connectDB();
    console.log('✅ Connected\n');

    // ── Step 1: Fix all existing question marks to 1 ──────
    console.log('🔧 Step 1: Fixing all existing question marks to 1...');
    const fixResult = await Question.updateMany({}, { $set: { marks: 1 } });
    console.log(`   ✅ Updated ${fixResult.modifiedCount} questions to 1 mark each\n`);

    // ── Step 2: Add new categories ────────────────────────
    console.log('📁 Step 2: Adding new categories...');
    let addedCats = 0;
    const createdCategories = [];

    for (const cat of newCategories) {
      const existing = await TestCategory.findOne({ name: cat.name });
      if (existing) {
        console.log(`   ⚠️  Category already exists: "${cat.name}" — skipping`);
        createdCategories.push(existing);
        continue;
      }
      const created = await TestCategory.create(cat);
      createdCategories.push(created);
      addedCats++;
      console.log(`   ✅ Created: "${created.name}" (ID: ${created._id})`);
    }
    console.log(`\n   ${addedCats} new categories added\n`);

    // ── Step 3: Add questions for new categories ──────────
    console.log('📝 Step 3: Adding questions for new categories...');
    let totalAdded = 0;

    for (const cat of createdCategories) {
      const questions = newQuestionsByCategory[cat.name];
      if (!questions) {
        console.log(`   ⚠️  No questions defined for: "${cat.name}"`);
        continue;
      }

      // Skip if already has questions
      const existing = await Question.countDocuments({ categoryId: cat._id });
      if (existing > 0) {
        console.log(`   ⚠️  "${cat.name}" already has ${existing} questions — skipping`);
        continue;
      }

      const questionsWithCategory = questions.map(q => ({
        ...q,
        categoryId: cat._id,
        marks: 1,  // force 1 mark for all new questions
      }));

      const inserted = await Question.insertMany(questionsWithCategory);
      totalAdded += inserted.length;

      const easy   = questions.filter(q => q.difficultyLevel === 'EASY').length;
      const medium = questions.filter(q => q.difficultyLevel === 'MEDIUM').length;
      const hard   = questions.filter(q => q.difficultyLevel === 'HARD').length;

      console.log(`   ✅ "${cat.name}": ${inserted.length} questions (Easy:${easy} Medium:${medium} Hard:${hard})`);

      // Update category totalMarks
      await TestCategory.findByIdAndUpdate(cat._id, { totalMarks: inserted.length });
    }

    // ── Step 4: Final report ──────────────────────────────
    console.log('\n' + '─'.repeat(50));
    const totalCats   = await TestCategory.countDocuments();
    const totalQs     = await Question.countDocuments();
    const marksCheck  = await Question.countDocuments({ marks: { $ne: 1 } });
    const byDifficulty = await Question.aggregate([
      { $group: { _id: '$difficultyLevel', count: { $sum: 1 } } }
    ]);

    console.log('\n📊 Final Database Summary:');
    console.log(`   Total categories : ${totalCats}`);
    console.log(`   Total questions  : ${totalQs}`);
    console.log(`   Questions ≠ 1 mark: ${marksCheck} (should be 0)`);
    console.log('\n   Difficulty breakdown:');
    byDifficulty.forEach(d => {
      console.log(`     ${d._id.padEnd(8)}: ${d.count} questions`);
    });

    console.log('\n✅ Seeding complete!\n');

  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error(err.stack);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    process.exit(0);
  }
}

seed();
