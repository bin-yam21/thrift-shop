# E2E Testing Setup

This directory contains end-to-end tests for the Thrift Store API.

## Prerequisites

1. PostgreSQL must be installed and running
2. Database credentials configured in `.env` file

## First-Time Setup

Before running e2e tests for the first time, you need to create the test database:

```bash
npm run test:e2e:setup
```

This script will:
- Connect to PostgreSQL using credentials from your `.env` file
- Create the `thrift-store-test` database if it doesn't exist
- Provide helpful error messages if something goes wrong

## Running Tests

Once the test database is set up, run the e2e tests:

```bash
npm run test:e2e
```

## Test Database Configuration

The tests use the following environment variables (with fallbacks):

- `TEST_DB_HOST` (falls back to `DB_HOST` or `localhost`)
- `TEST_DB_PORT` (falls back to `DB_PORT` or `5432`)
- `TEST_DB_USERNAME` (falls back to `DB_USERNAME` or `postgres`)
- `TEST_DB_PASSWORD` (falls back to `DB_PASSWORD` or empty string)
- `TEST_DB_NAME` (falls back to `thrift-store-test`)

### Using a Separate Test Configuration

If you want to use different credentials for testing, create a `.env.test` file:

```bash
cp .env.test.example .env.test
```

Then update the values in `.env.test` with your test database credentials.

## How Tests Work

1. **beforeEach**: Creates a fresh test application with a clean database schema
   - Connects to the test database
   - Drops all existing tables (dropSchema: true)
   - Creates new tables based on entities (synchronize: true)
   - Timeout: 30 seconds to allow for database connection

2. **Test Execution**: Each test runs against the clean database

3. **afterEach**: Cleans up after each test
   - Clears all data from tables
   - Closes the application

## Troubleshooting

### Connection Timeout Errors

If you see timeout errors:
1. Make sure PostgreSQL is running
2. Verify your database credentials in `.env`
3. Run the setup script: `npm run test:e2e:setup`

### Database Does Not Exist

Error: `database "thrift-store-test" does not exist`

Solution: Run `npm run test:e2e:setup` to create the database

### Permission Denied

Error: `permission denied to create database`

Solution: Make sure your PostgreSQL user has permission to create databases:
```sql
ALTER USER postgres CREATEDB;
```

### Connection Refused

Error: `connect ECONNREFUSED`

Solution: Make sure PostgreSQL is running:
```bash
# On Windows (if using PostgreSQL service)
net start postgresql-x64-14

# On macOS
brew services start postgresql

# On Linux
sudo systemctl start postgresql
```
