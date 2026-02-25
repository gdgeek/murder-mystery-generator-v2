# Quick Start: Running the E2E Test

## Prerequisites

1. **MySQL Server**: Ensure MySQL is running on your machine
   ```bash
   # Check if MySQL is running
   mysql --version
   ```

2. **Node.js**: Version 18 or higher
   ```bash
   node --version
   ```

3. **Dependencies**: Install all required packages
   ```bash
   cd backend
   npm install
   ```

## Running the Test

### Option 1: Using npm script (Recommended)

```bash
cd backend
npm run test:e2e
```

### Option 2: Using tsx directly

```bash
cd backend
npx tsx test-e2e.ts
```

### Option 3: With custom database configuration

```bash
cd backend
TEST_MYSQL_HOST=localhost \
TEST_MYSQL_PORT=3306 \
TEST_MYSQL_USER=root \
TEST_MYSQL_PASSWORD=your_password \
TEST_MYSQL_DATABASE=murder_mystery_test \
npm run test:e2e
```

## What Happens During the Test

1. **Database Setup** (automatic)
   - Creates test database if it doesn't exist
   - Creates required tables (characters, scripts, character_experiences)
   - Cleans existing test data

2. **Pipeline Execution**
   - Initializes all components (MockLLMClient, GenerationFramework, Stages, PipelineEngine)
   - Registers 3 stages (Stage1Background, Stage2FactionBattle, Stage3Documents)
   - Configures review gates to auto-approve
   - Runs the complete pipeline with sample input

3. **Verification**
   - Validates FinalOutput structure
   - Checks all required fields are present
   - Verifies database persistence

4. **Cleanup**
   - Closes database connections

## Expected Results

### Success Output

```
============================================================
Murder Mystery Generator - End-to-End Test
============================================================
✓ Test database setup complete
✓ Dependencies initialized
✓ Stages initialized
✓ Pipeline engine configured
✓ Pipeline execution completed in XXXms
✓ Characters: 4 (expected 4)
✓ Worldview present
✓ CoreTrick present
✓ GameStructure present
✓ All tests passed! ✓
```

### Exit Code
- `0` = Success
- `1` = Failure

## Troubleshooting

### "Cannot connect to MySQL"

**Solution**: Ensure MySQL is running and credentials are correct

```bash
# Test MySQL connection
mysql -u root -p -e "SELECT 1"

# Or with custom host/port
mysql -h localhost -P 3306 -u root -p -e "SELECT 1"
```

### "Permission denied to create database"

**Solution**: Grant necessary permissions to the MySQL user

```sql
GRANT ALL PRIVILEGES ON murder_mystery_test.* TO 'root'@'localhost';
FLUSH PRIVILEGES;
```

### "Module not found" errors

**Solution**: Reinstall dependencies

```bash
cd backend
rm -rf node_modules package-lock.json
npm install
```

## Test Duration

The test typically completes in **2-5 seconds** because:
- Uses mock LLM client (no real API calls)
- Runs on local database
- No network latency

## Database Cleanup

The test automatically cleans the test database before each run. To manually clean:

```sql
USE murder_mystery_test;
DELETE FROM character_experiences;
DELETE FROM scripts;
DELETE FROM characters;
```

Or drop the entire test database:

```sql
DROP DATABASE IF EXISTS murder_mystery_test;
```

## Next Steps

After successful E2E test:
1. Review the generated data in the test database
2. Run unit tests: `npm test`
3. Start the development server: `npm run dev`
4. Test with real LLM APIs (requires API keys)

## CI/CD Integration

Add to your CI pipeline:

```yaml
# .github/workflows/test.yml
name: E2E Test
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      mysql:
        image: mysql:8.0
        env:
          MYSQL_ROOT_PASSWORD: root
          MYSQL_DATABASE: murder_mystery_test
        ports:
          - 3306:3306
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: cd backend && npm install
      - run: cd backend && npm run test:e2e
        env:
          TEST_MYSQL_HOST: 127.0.0.1
          TEST_MYSQL_USER: root
          TEST_MYSQL_PASSWORD: root
```
