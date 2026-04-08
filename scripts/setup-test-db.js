#!/usr/bin/env node

/**
 * Setup script for creating the test database
 * 
 * This script connects to PostgreSQL and creates the test database if it doesn't exist.
 * It uses credentials from .env file.
 * 
 * Usage:
 *   node scripts/setup-test-db.js
 * 
 * Make sure PostgreSQL is running before executing this script.
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env file
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  const env = {};
  
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('#')) {
        const [key, ...valueParts] = trimmedLine.split('=');
        if (key && valueParts.length > 0) {
          env[key.trim()] = valueParts.join('=').trim();
        }
      }
    });
  }
  
  return env;
}

async function setupTestDatabase() {
  const env = loadEnv();
  
  // Database configuration from environment variables
  const config = {
    host: env.TEST_DB_HOST || env.DB_HOST || 'localhost',
    port: parseInt(env.TEST_DB_PORT || env.DB_PORT || '5432', 10),
    user: env.TEST_DB_USERNAME || env.DB_USERNAME || 'postgres',
    password: env.TEST_DB_PASSWORD || env.DB_PASSWORD || '',
    database: 'postgres', // Connect to default database first
  };
  
  const testDbName = env.TEST_DB_NAME || 'thrift-store-test';
  
  console.log('='.repeat(60));
  console.log('Test Database Setup Script');
  console.log('='.repeat(60));
  console.log(`Host: ${config.host}`);
  console.log(`Port: ${config.port}`);
  console.log(`User: ${config.user}`);
  console.log(`Test Database: ${testDbName}`);
  console.log('='.repeat(60));
  
  const client = new Client(config);
  
  try {
    console.log('\n[1/3] Connecting to PostgreSQL...');
    await client.connect();
    console.log('✓ Connected successfully');
    
    // Check if test database exists
    console.log('\n[2/3] Checking if test database exists...');
    const result = await client.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [testDbName]
    );
    
    if (result.rows.length > 0) {
      console.log(`✓ Test database "${testDbName}" already exists`);
    } else {
      console.log(`✗ Test database "${testDbName}" does not exist`);
      console.log('\n[3/3] Creating test database...');
      await client.query(`CREATE DATABASE "${testDbName}"`);
      console.log(`✓ Test database "${testDbName}" created successfully`);
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✓ Setup completed successfully!');
    console.log('='.repeat(60));
    console.log('\nYou can now run your e2e tests:');
    console.log('  npm run test:e2e');
    console.log('\n');
    
  } catch (error) {
    console.error('\n' + '='.repeat(60));
    console.error('✗ Error during setup:');
    console.error('='.repeat(60));
    console.error(error.message);
    console.error('\nTroubleshooting:');
    console.error('1. Make sure PostgreSQL is running');
    console.error('2. Verify your database credentials in .env file');
    console.error('3. Ensure the PostgreSQL user has permission to create databases');
    console.error('\nConnection details used:');
    console.error(`   Host: ${config.host}`);
    console.error(`   Port: ${config.port}`);
    console.error(`   User: ${config.user}`);
    console.error('\n');
    process.exit(1);
  } finally {
    await client.end();
  }
}

// Run the setup
setupTestDatabase();
