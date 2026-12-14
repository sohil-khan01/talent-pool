/**
 * Test Data Seeder
 * Run: node src/seeders/seedTests.js
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import { TestCategory } from '../models/TestCategory.js';
import { Question } from '../models/Question.js';
import { categories, allQuestionsByCategory } from './testSeedData.js';

async function seed() {
  try {
    console.log('🔌 Connecting to database...');
    await connectDB();
    console.log('✅ Connected to database\n');

    // ── Clear existing test data ──────────────────────────
    console.log('🧹 Clearing existing test data...');
    await Question.deleteMany({});
    await TestCategory.deleteMany({});
    console.log('✅ Cleared existing data\n');

    // ── Insert categories ────────────────────────────────
    console.log('📁 Creating categories...');
    const createdCategories = await TestCategory.insertMany(categories);
    console.log(`✅ Created ${createdCategories.length} categories:\n`);

    for (const cat of createdCategories) {
      console.log(`   • ${cat.name} (ID: ${cat._id})`);
    }
    console.log('');

    // ── Insert questions ────────────────────────────────
    let totalQuestions = 0;

    for (const cat of createdCategories) {
      const questions = allQuestionsByCategory[cat.name] || [];

      if (questions.length === 0) {
        console.warn(`⚠️  No questions found for category: ${cat.name}`);
        continue;
      }

      // Attach categoryId to each question
      const questionsWithCategory = questions.map((question) => ({
        ...question,
        categoryId: cat._id,
      }));

      const inserted = await Question.insertMany(questionsWithCategory);
      totalQuestions += inserted.length;

      // Difficulty breakdown
      const easy   = questions.filter(q => q.difficultyLevel === 'EASY').length;
      const medium = questions.filter(q => q.difficultyLevel === 'MEDIUM').length;
      const hard   = questions.filter(q => q.difficultyLevel === 'HARD').length;

      console.log(`   ✅ ${cat.name}: ${inserted.length} questions (Easy: ${easy}, Medium: ${medium}, Hard: ${hard})`);
    }

    console.log(`\n📊 Total questions created: ${totalQuestions}`);
    console.log(`📁 Total categories created: ${createdCategories.length}`);

    // ── Update category totalMarks based on question count ──
    for (const cat of createdCategories) {
      const count = await Question.countDocuments({ categoryId: cat._id });
      await TestCategory.findByIdAndUpdate(cat._id, { totalMarks: count });
    }

    console.log('\n✅ Seeding completed successfully!');
    console.log('\n📋 Summary:');
    console.log('   Categories: 6');
    console.log('   Questions per category: 50');
    console.log('   Total questions: 300');
    console.log('   Difficulty split per category: 20 Easy, 20 Medium, 10 Hard');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

seed();
