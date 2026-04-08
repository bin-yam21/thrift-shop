const { DataSource } = require('typeorm');
require('dotenv').config();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'thrift-store',
});

async function recordMigration() {
  try {
    await dataSource.initialize();
    console.log('Connected to database');
    
    // Check if migration already exists
    const existing = await dataSource.query(
      "SELECT * FROM migrations WHERE name = 'AddImagesToItems1700000000001'"
    );
    
    if (existing.length > 0) {
      console.log('Migration already recorded');
      await dataSource.destroy();
      return;
    }
    
    // Insert migration record
    await dataSource.query(
      "INSERT INTO migrations (timestamp, name) VALUES ($1, $2)",
      [1700000000001, 'AddImagesToItems1700000000001']
    );
    
    console.log('Successfully recorded migration: AddImagesToItems1700000000001');
    
    // Verify
    const migrations = await dataSource.query('SELECT * FROM migrations ORDER BY timestamp');
    console.log('\nAll migrations:');
    console.table(migrations);
    
    await dataSource.destroy();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

recordMigration();
