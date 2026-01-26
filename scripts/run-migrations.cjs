#!/usr/bin/env node
/**
 * Run Supabase migrations directly against remote database
 * Usage: node scripts/run-migrations.js [migration_number]
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

require('dotenv').config();

const MIGRATIONS_DIR = path.join(__dirname, '..', 'supabase', 'migrations');

async function runMigration(client, migrationFile) {
  const filePath = path.join(MIGRATIONS_DIR, migrationFile);
  const sql = fs.readFileSync(filePath, 'utf8');

  console.log(`\n📄 Running: ${migrationFile}`);
  console.log('─'.repeat(50));

  try {
    await client.query(sql);
    console.log(`✅ ${migrationFile} completed successfully`);
    return true;
  } catch (error) {
    console.error(`❌ ${migrationFile} failed:`, error.message);
    return false;
  }
}

async function main() {
  const specificMigration = process.argv[2];

  // Use DIRECT_URL for migrations (not pooled connection)
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;

  if (!connectionString) {
    console.error('❌ No DATABASE_URL or DIRECT_URL found in .env');
    process.exit(1);
  }

  console.log('🔌 Connecting to Supabase...');

  const client = new Client({ connectionString });

  try {
    await client.connect();
    console.log('✅ Connected to database');

    // Get all migration files
    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    if (specificMigration) {
      // Run specific migration
      const migrationFile = files.find(f => f.includes(specificMigration));
      if (!migrationFile) {
        console.error(`❌ Migration not found: ${specificMigration}`);
        console.log('Available migrations:', files.join(', '));
        process.exit(1);
      }
      await runMigration(client, migrationFile);
    } else {
      // Run all migrations 024-027 (the new social ones)
      const socialMigrations = files.filter(f =>
        f.startsWith('024_') ||
        f.startsWith('025_') ||
        f.startsWith('026_') ||
        f.startsWith('027_')
      );

      console.log(`\n📋 Found ${socialMigrations.length} social migrations to run:`);
      socialMigrations.forEach(m => console.log(`   - ${m}`));

      for (const migration of socialMigrations) {
        const success = await runMigration(client, migration);
        if (!success) {
          console.error('\n⚠️  Stopping due to migration failure');
          break;
        }
      }
    }

    console.log('\n🎉 Migration complete!');

  } catch (error) {
    console.error('❌ Connection error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
