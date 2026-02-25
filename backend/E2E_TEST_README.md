# End-to-End Test for Murder Mystery Generator

## Overview

This end-to-end test verifies that the complete pipeline works from API call to database persistence. It tests the entire system without requiring actual LLM API calls by using a mock LLM client.

## What It Tests

1. **Pipeline Execution**: Verifies that all three stages execute successfully
2. **FinalOutput Structure**: Validates the complete output structure including:
   - 4 Characters
   - Worldview
   - Core Trick
   - Game Structure (Prologue, Act 1, Act 2 with branches, Act 3 with branches, Epilogue with endings)
   - DM Manual
   - 4 Player Manuals
   - Clue Cards
   - Metadata
3. **Database Persistence**: Confirms that data is correctly saved to the database:
   - Characters table
   - Scripts table
   - Character experiences table

## Components

### 1. MockLLMClient (`src/llm/MockLLMClient.ts`)

A mock implementation of the LLM client that returns valid JSON responses without calling real APIs. It detects the type of generation request based on the prompt content and returns appropriate mock data.

**Features:**
- Returns valid JSON for all generation types
- Simulates both complete and streaming modes
- No external API calls required
- Fast execution for testing

### 2. E2E Test Script (`test-e2e.ts`)

The main test script that:
- Sets up a test database
- Initializes all dependencies (DatabaseConnection, Repositories, GenerationFramework, Stages, PipelineEngine)
- Registers all 3 stages
- Configures review gates to auto-approve
- Runs the pipeline with sample input
- Verifies the FinalOutput structure
- Checks database persistence
- Prints detailed success/failure results

## Running the Test

### Prerequisites

1. MySQL server running (default: localhost:3306)
2. Node.js and npm installed
3. Dependencies installed (`npm install`)

### Configuration

The test uses environment variables for database configuration:

```bash
TEST_MYSQL_HOST=localhost      # Default: localhost
TEST_MYSQL_PORT=3306           # Default: 3306
TEST_MYSQL_USER=root           # Default: root
TEST_MYSQL_PASSWORD=           # Default: empty
TEST_MYSQL_DATABASE=murder_mystery_test  # Default: murder_mystery_test
```

### Run the Test

```bash
# Using npm script
npm run test:e2e

# Or directly with tsx
npx tsx test-e2e.ts
```

### Expected Output

The test will output colored console messages showing:

```
============================================================
Murder Mystery Generator - End-to-End Test
============================================================
ℹ Setting up test database...
✓ Test database setup complete
ℹ Cleaning test database...
✓ Test database cleaned
ℹ Initializing dependencies...
✓ Dependencies initialized
ℹ Initializing stages...
✓ Stages initialized
ℹ Initializing pipeline engine...
✓ Pipeline engine configured

============================================================
Running Pipeline
============================================================
ℹ Input: {...}
ℹ Executing pipeline...
✓ Pipeline execution completed in XXXms

============================================================
Verifying FinalOutput Structure
============================================================
✓ Characters: 4 (expected 4)
✓ Worldview present
✓ CoreTrick present
✓ GameStructure present
✓ Prologue present
✓ Act 1 present
✓ Act 2 branches: 2
✓ Act 3 branches: 4
✓ Epilogue endings: 4
✓ DM Manual present
✓ Player Manuals: 4 (expected 4)
✓ Clue Cards: 6
✓ Metadata present

============================================================
Verifying Database Persistence
============================================================
ℹ Checking characters in database...
✓ Characters persisted: 4/4
ℹ Checking script in database...
✓ Script persisted (found 1 matching script(s))
ℹ Checking character experiences in database...
✓ Character experiences persisted: 4/4

============================================================
Test Results
============================================================
✓ All tests passed! ✓

The complete pipeline works correctly:
  ✓ Pipeline execution completed
  ✓ FinalOutput structure valid
  ✓ Characters persisted to database
  ✓ Script persisted to database
  ✓ Character experiences persisted
```

### Exit Codes

- `0`: All tests passed
- `1`: One or more tests failed or an error occurred

## Test Database

The test automatically:
1. Creates a test database if it doesn't exist
2. Creates the required tables (characters, scripts, character_experiences)
3. Cleans the database before each test run
4. Closes the connection after the test

**Note**: The test database is separate from the production database to avoid data conflicts.

## Troubleshooting

### Database Connection Issues

If you see database connection errors:
1. Ensure MySQL is running
2. Check the connection credentials
3. Verify the user has permissions to create databases and tables

### Test Failures

If specific tests fail:
1. Check the error messages for details
2. Verify that all dependencies are installed
3. Ensure the database schema is up to date
4. Check that the MockLLMClient is returning valid JSON

### Performance

The test should complete in a few seconds since it uses mock data. If it takes longer:
1. Check database performance
2. Verify no actual API calls are being made
3. Check for network issues if using a remote database

## Integration with CI/CD

This test can be integrated into CI/CD pipelines:

```yaml
# Example GitHub Actions workflow
- name: Run E2E Test
  run: npm run test:e2e
  env:
    TEST_MYSQL_HOST: localhost
    TEST_MYSQL_PORT: 3306
    TEST_MYSQL_USER: root
    TEST_MYSQL_PASSWORD: ${{ secrets.MYSQL_PASSWORD }}
```

## Future Enhancements

Potential improvements:
1. Add more detailed validation of generated content
2. Test error handling and edge cases
3. Add performance benchmarks
4. Test with different input configurations
5. Add integration tests with real LLM APIs (optional)
