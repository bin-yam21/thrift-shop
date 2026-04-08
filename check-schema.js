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

async function checkSchema() {
  try {
    await dataSource.initialize();
    console.log('Connected to database');
    
    // Check migrations table
    const migrations = await dataSource.query('SELECT * FROM migrations ORDER BY timestamp');
    console.log('\nExecuted migrations:');
    console.table(migrations);
    
    // Check items table structure
    const columns = await dataSource.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_name = 'items' 
      ORDER BY ordinal_position
    `);
    console.log('\nItems table columns:');
    console.table(columns);
    
    await dataSource.destroy();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

checkSchema();
