-- ============================================================================
-- Murder Mystery Generator - Database Schema
-- ============================================================================
-- 本 Schema 定义三张表：characters（角色）、scripts（剧本）、character_experiences（角色经历关联表）
-- 使用 MySQL 作为数据库引擎

-- ============================================================================
-- characters 表 - 存储角色固有属性
-- ============================================================================
CREATE TABLE IF NOT EXISTS characters (
  character_id VARCHAR(36) PRIMARY KEY,  -- UUID
  name VARCHAR(255) NOT NULL,
  zodiac VARCHAR(50) NOT NULL,           -- 星座
  blood_type ENUM('A', 'B', 'AB', 'O') NOT NULL,
  personality TEXT NOT NULL,             -- 性格描述
  appearance TEXT NOT NULL,              -- 相貌描述
  mbti ENUM(
    'INTJ', 'INTP', 'ENTJ', 'ENTP',
    'INFJ', 'INFP', 'ENFJ', 'ENFP',
    'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
    'ISTP', 'ISFP', 'ESTP', 'ESFP'
  ) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_characters_mbti (mbti),
  INDEX idx_characters_zodiac (zodiac),
  INDEX idx_characters_blood_type (blood_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- scripts 表 - 存储剧本完整体
-- ============================================================================
CREATE TABLE IF NOT EXISTS scripts (
  script_id VARCHAR(36) PRIMARY KEY,     -- UUID
  final_output JSON NOT NULL,            -- 完整 FinalOutput JSON
  script_style ENUM(
    'DETECTIVE', 'DRAMA', 'DISCOVER', 'DESTINY', 'DREAM', 'DIMENSION', 'DEATH'
  ) NOT NULL,
  trick_type ENUM(
    'Locked_Room', 'Alibi_Trick', 'Poison', 'Disguise',
    'Psychological_Trick', 'Mechanical_Trick', 'Clock_Trick', 'Double_Trick'
  ) NOT NULL,
  diversity_seed VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_scripts_script_style (script_style),
  INDEX idx_scripts_trick_type (trick_type),
  INDEX idx_scripts_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- character_experiences 表 - 角色经历关联表
-- ============================================================================
CREATE TABLE IF NOT EXISTS character_experiences (
  experience_id VARCHAR(36) PRIMARY KEY, -- UUID
  character_id VARCHAR(36) NOT NULL,     -- FK → characters.character_id
  script_id VARCHAR(36) NOT NULL,        -- FK → scripts.script_id
  faction ENUM('Murderer', 'Innocent') NOT NULL,
  information_fragments JSON,            -- JSON 数组（Innocent 专属）
  deception_strategies JSON,             -- JSON 数组（Murderer 专属）
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (character_id) REFERENCES characters(character_id) ON DELETE CASCADE,
  FOREIGN KEY (script_id) REFERENCES scripts(script_id) ON DELETE CASCADE,
  
  INDEX idx_experiences_character_id (character_id),
  INDEX idx_experiences_script_id (script_id),
  INDEX idx_experiences_faction (faction)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

