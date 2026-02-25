/**
 * End-to-End Test for Murder Mystery Generator System
 * 
 * Tests the complete pipeline from API call to database persistence
 */

import { PipelineEngine } from './src/pipeline/PipelineEngine.js';
import { Stage1Background } from './src/stages/Stage1Background.js';
import { Stage2FactionBattle } from './src/stages/stage2/Stage2FactionBattle.js';
import { Stage3Documents } from './src/stages/Stage3Documents.js';
import { DefaultGenerationFramework } from './src/framework/GenerationFramework.js';
import { MockLLMClient } from './src/llm/MockLLMClient.js';
import { UsedTrickRecord } from './src/tricks/UsedTrickRecord.js';
import { CharacterRepository } from './src/db/CharacterRepository.js';
import { ScriptRepository } from './src/db/ScriptRepository.js';
import { DatabaseConnection } from './src/db/Database.js';
import { PlayerInput, ScriptStyle, GameplayMode } from './src/types/index.js';
import * as mysql from 'mysql2/promise';

// Test configuration
const TEST_DB_CONFIG = {
  host: process.env.TEST_MYSQL_HOST || 'localhost',
  port: parseInt(process.env.TEST_MYSQL_PORT || '3306', 10),
  user: process.env.TEST_MYSQL_USER || 'root',
  password: process.env.TEST_MYSQL_PASSWORD || '',
  database: process.env.TEST_MYSQL_DATABASE || 'murder_mystery_test',
};

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message: string) {
  log(`✓ ${message}`, 'green');
}

function logError(message: string) {
  log(`✗ ${message}`, 'red');
}

function logInfo(message: string) {
  log(`ℹ ${message}`, 'cyan');
}

function logSection(message: string) {
  log(`\n${'='.repeat(60)}`, 'blue');
  log(message, 'blue');
  log('='.repeat(60), 'blue');
}

/**
 * Setup test database
 */
async function setupTestDatabase(): Promise<mysql.Pool> {
  logInfo('Setting up test database...');
  
  // Create connection without database to create it if needed
  const connection = await mysql.createConnection({
    host: TEST_DB_CONFIG.host,
    port: TEST_DB_CONFIG.port,
    user: TEST_DB_CONFIG.user,
    password: TEST_DB_CONFIG.password,
  });

  // Create database if not exists
  await connection.query(`CREATE DATABASE IF NOT EXISTS ${TEST_DB_CONFIG.database}`);
  await connection.end();

  // Create pool with database
  const pool = mysql.createPool({
    ...TEST_DB_CONFIG,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  // Create tables
  const schema = `
    CREATE TABLE IF NOT EXISTS characters (
      character_id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      zodiac VARCHAR(20) NOT NULL,
      blood_type ENUM('A', 'B', 'AB', 'O') NOT NULL,
      personality TEXT NOT NULL,
      appearance TEXT NOT NULL,
      mbti VARCHAR(4) NOT NULL,
      created_at DATETIME NOT NULL,
      INDEX idx_mbti (mbti),
      INDEX idx_zodiac (zodiac),
      INDEX idx_blood_type (blood_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    CREATE TABLE IF NOT EXISTS scripts (
      script_id VARCHAR(36) PRIMARY KEY,
      final_output JSON NOT NULL,
      script_style VARCHAR(20) NOT NULL,
      trick_type VARCHAR(50) NOT NULL,
      diversity_seed VARCHAR(100) NOT NULL,
      created_at DATETIME NOT NULL,
      INDEX idx_script_style (script_style),
      INDEX idx_trick_type (trick_type),
      INDEX idx_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    CREATE TABLE IF NOT EXISTS character_experiences (
      experience_id VARCHAR(36) PRIMARY KEY,
      character_id VARCHAR(36) NOT NULL,
      script_id VARCHAR(36) NOT NULL,
      faction ENUM('Murderer', 'Innocent') NOT NULL,
      information_fragments JSON,
      deception_strategies JSON,
      created_at DATETIME NOT NULL,
      FOREIGN KEY (character_id) REFERENCES characters(character_id) ON DELETE CASCADE,
      FOREIGN KEY (script_id) REFERENCES scripts(script_id) ON DELETE CASCADE,
      INDEX idx_character_id (character_id),
      INDEX idx_script_id (script_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;

  const statements = schema.split(';').filter(s => s.trim());
  for (const statement of statements) {
    if (statement.trim()) {
      await pool.execute(statement);
    }
  }

  logSuccess('Test database setup complete');
  return pool;
}

/**
 * Clean test database
 */
async function cleanTestDatabase(pool: mysql.Pool): Promise<void> {
  logInfo('Cleaning test database...');
  await pool.execute('DELETE FROM character_experiences');
  await pool.execute('DELETE FROM scripts');
  await pool.execute('DELETE FROM characters');
  logSuccess('Test database cleaned');
}

/**
 * Run the end-to-end test
 */
async function runE2ETest(): Promise<boolean> {
  let pool: mysql.Pool | null = null;
  let testPassed = true;

  try {
    logSection('Murder Mystery Generator - End-to-End Test');

    // Setup database
    pool = await setupTestDatabase();
    await cleanTestDatabase(pool);

    // Initialize dependencies
    logInfo('Initializing dependencies...');
    const mockLLMClient = new MockLLMClient();
    const generationFramework = new DefaultGenerationFramework(mockLLMClient);
    const usedTrickRecord = new UsedTrickRecord();
    const characterRepository = new CharacterRepository(pool);
    const scriptRepository = new ScriptRepository(pool);
    logSuccess('Dependencies initialized');

    // Initialize stages
    logInfo('Initializing stages...');
    const stage1 = new Stage1Background(
      generationFramework,
      usedTrickRecord,
      characterRepository
    );
    const stage2 = new Stage2FactionBattle(generationFramework);
    const stage3 = new Stage3Documents(generationFramework);
    logSuccess('Stages initialized');

    // Initialize pipeline engine
    logInfo('Initializing pipeline engine...');
    const pipelineEngine = new PipelineEngine(characterRepository, scriptRepository);
    
    // Register stages
    pipelineEngine.registerStage(1, stage1);
    pipelineEngine.registerStage(2, stage2);
    pipelineEngine.registerStage(3, stage3);
    
    // Configure review gates to auto-approve
    pipelineEngine.configureReviewGate(1, 'auto-approve');
    pipelineEngine.configureReviewGate(2, 'auto-approve');
    pipelineEngine.configureReviewGate(3, 'auto-approve');
    logSuccess('Pipeline engine configured');

    // Prepare sample input
    logSection('Running Pipeline');
    const sampleInput: PlayerInput = {
      scriptStyle: ScriptStyle.DETECTIVE,
      diversitySeed: 'test-seed-' + Date.now(),
      gameplayMode: GameplayMode.FACTION_BATTLE,
      pluginConfig: [],
    };
    logInfo(`Input: ${JSON.stringify(sampleInput, null, 2)}`);

    // Run pipeline
    logInfo('Executing pipeline...');
    const startTime = Date.now();
    const finalOutput = await pipelineEngine.run(sampleInput);
    const duration = Date.now() - startTime;
    logSuccess(`Pipeline execution completed in ${duration}ms`);

    // Verify FinalOutput structure
    logSection('Verifying FinalOutput Structure');
    
    if (!finalOutput.characters || finalOutput.characters.length !== 4) {
      logError(`Expected 4 characters, got ${finalOutput.characters?.length || 0}`);
      testPassed = false;
    } else {
      logSuccess(`Characters: ${finalOutput.characters.length} (expected 4)`);
    }

    if (!finalOutput.worldview) {
      logError('Worldview is missing');
      testPassed = false;
    } else {
      logSuccess('Worldview present');
    }

    if (!finalOutput.coreTrick) {
      logError('CoreTrick is missing');
      testPassed = false;
    } else {
      logSuccess('CoreTrick present');
    }

    if (!finalOutput.gameStructure) {
      logError('GameStructure is missing');
      testPassed = false;
    } else {
      logSuccess('GameStructure present');
      
      // Verify game structure components
      if (!finalOutput.gameStructure.prologue) {
        logError('Prologue is missing');
        testPassed = false;
      } else {
        logSuccess('Prologue present');
      }

      if (!finalOutput.gameStructure.act1) {
        logError('Act 1 is missing');
        testPassed = false;
      } else {
        logSuccess('Act 1 present');
      }

      if (!finalOutput.gameStructure.act2 || finalOutput.gameStructure.act2.branches.length < 2) {
        logError(`Act 2 should have at least 2 branches, got ${finalOutput.gameStructure.act2?.branches.length || 0}`);
        testPassed = false;
      } else {
        logSuccess(`Act 2 branches: ${finalOutput.gameStructure.act2.branches.length}`);
      }

      if (!finalOutput.gameStructure.act3 || finalOutput.gameStructure.act3.branches.length < 2) {
        logError(`Act 3 should have at least 2 branches, got ${finalOutput.gameStructure.act3?.branches.length || 0}`);
        testPassed = false;
      } else {
        logSuccess(`Act 3 branches: ${finalOutput.gameStructure.act3.branches.length}`);
      }

      if (!finalOutput.gameStructure.epilogue || finalOutput.gameStructure.epilogue.endings.length < 3) {
        logError(`Epilogue should have at least 3 endings, got ${finalOutput.gameStructure.epilogue?.endings.length || 0}`);
        testPassed = false;
      } else {
        logSuccess(`Epilogue endings: ${finalOutput.gameStructure.epilogue.endings.length}`);
      }
    }

    if (!finalOutput.dmManual) {
      logError('DM Manual is missing');
      testPassed = false;
    } else {
      logSuccess('DM Manual present');
    }

    if (!finalOutput.playerManuals || finalOutput.playerManuals.length !== 4) {
      logError(`Expected 4 player manuals, got ${finalOutput.playerManuals?.length || 0}`);
      testPassed = false;
    } else {
      logSuccess(`Player Manuals: ${finalOutput.playerManuals.length} (expected 4)`);
    }

    if (!finalOutput.clueCards || finalOutput.clueCards.length === 0) {
      logError('Clue cards are missing or empty');
      testPassed = false;
    } else {
      logSuccess(`Clue Cards: ${finalOutput.clueCards.length}`);
    }

    if (!finalOutput.metadata) {
      logError('Metadata is missing');
      testPassed = false;
    } else {
      logSuccess('Metadata present');
      logInfo(`  - Started at: ${finalOutput.metadata.startedAt}`);
      logInfo(`  - Trick type: ${finalOutput.metadata.trickType}`);
      logInfo(`  - Script style: ${finalOutput.metadata.scriptStyle}`);
      logInfo(`  - Stage timings: ${JSON.stringify(finalOutput.metadata.stageTimings)}`);
    }

    // Verify database persistence
    logSection('Verifying Database Persistence');

    // Check characters
    logInfo('Checking characters in database...');
    let characterCount = 0;
    for (const character of finalOutput.characters) {
      const dbCharacter = await characterRepository.findById(character.id);
      if (!dbCharacter) {
        logError(`Character ${character.name} (${character.id}) not found in database`);
        testPassed = false;
      } else {
        characterCount++;
      }
    }
    if (characterCount === 4) {
      logSuccess(`Characters persisted: ${characterCount}/4`);
    } else {
      logError(`Characters persisted: ${characterCount}/4`);
      testPassed = false;
    }

    // Check script
    logInfo('Checking script in database...');
    const scripts = await scriptRepository.findByFilter({
      scriptStyle: finalOutput.metadata.scriptStyle,
      trickType: finalOutput.metadata.trickType,
    });
    if (scripts.length === 0) {
      logError('Script not found in database');
      testPassed = false;
    } else {
      logSuccess(`Script persisted (found ${scripts.length} matching script(s))`);
      const script = scripts[0];
      logInfo(`  - Script ID: ${script.scriptId}`);
      logInfo(`  - Created at: ${script.createdAt}`);
    }

    // Check character experiences
    logInfo('Checking character experiences in database...');
    let experienceCount = 0;
    for (const character of finalOutput.characters) {
      const experiences = await characterRepository.findExperiencesByCharacterId(character.id);
      if (experiences.length === 0) {
        logError(`No experiences found for character ${character.name} (${character.id})`);
        testPassed = false;
      } else {
        experienceCount += experiences.length;
      }
    }
    if (experienceCount === 4) {
      logSuccess(`Character experiences persisted: ${experienceCount}/4`);
    } else {
      logError(`Character experiences persisted: ${experienceCount}/4`);
      testPassed = false;
    }

    // Final result
    logSection('Test Results');
    if (testPassed) {
      logSuccess('All tests passed! ✓');
      log('\nThe complete pipeline works correctly:', 'green');
      log('  ✓ Pipeline execution completed', 'green');
      log('  ✓ FinalOutput structure valid', 'green');
      log('  ✓ Characters persisted to database', 'green');
      log('  ✓ Script persisted to database', 'green');
      log('  ✓ Character experiences persisted', 'green');
    } else {
      logError('Some tests failed! ✗');
    }

    return testPassed;

  } catch (error) {
    logError(`Test failed with error: ${error}`);
    if (error instanceof Error) {
      console.error(error.stack);
    }
    return false;
  } finally {
    // Cleanup
    if (pool) {
      logInfo('Closing database connection...');
      await pool.end();
      logSuccess('Database connection closed');
    }
  }
}

// Run the test
runE2ETest()
  .then((passed) => {
    process.exit(passed ? 0 : 1);
  })
  .catch((error) => {
    logError(`Unexpected error: ${error}`);
    process.exit(1);
  });
