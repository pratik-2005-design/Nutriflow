-- =====================================================================
-- NutriFlow Schema Migration Script (MySQL 8.x, non-destructive)
-- Target database: fitness_diet_db
--
-- Aligns existing tables (clients, diet_plans, meal_logs, weight_logs,
-- water_logs) with backend/src/main/java/com/fitness/dietmanager/Entities.java
-- and database/schema.sql.
--
-- Safety guarantees:
--   - Does NOT drop any tables
--   - Does NOT delete any existing rows
--   - Idempotent: checks INFORMATION_SCHEMA before every ALTER TABLE
--   - Backfills safe defaults for existing rows before NOT NULL / UNIQUE
--   - Cleans up temporary helper procedures when finished
--
-- Run this entire script in MySQL Workbench as root (or DDL-privileged user).
-- =====================================================================

USE fitness_diet_db;
SET time_zone = '+05:30';

DROP PROCEDURE IF EXISTS nf_add_col;
DROP PROCEDURE IF EXISTS nf_mod_col;
DROP PROCEDURE IF EXISTS nf_add_idx_cols;
DROP PROCEDURE IF EXISTS nf_add_unique_cols;
DROP PROCEDURE IF EXISTS nf_add_fk;
DROP PROCEDURE IF EXISTS nf_add_check;

DELIMITER $$

-- Add a column only if it does not already exist.
CREATE PROCEDURE nf_add_col(
  IN p_table VARCHAR(64),
  IN p_col   VARCHAR(64),
  IN p_def   TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = p_table
      AND COLUMN_NAME  = p_col
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_col, '` ', p_def);
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

-- Modify a column definition only if the column already exists.
CREATE PROCEDURE nf_mod_col(
  IN p_table VARCHAR(64),
  IN p_col   VARCHAR(64),
  IN p_def   TEXT
)
BEGIN
  IF EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = p_table
      AND COLUMN_NAME  = p_col
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', p_table, '` MODIFY COLUMN `', p_col, '` ', p_def);
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

-- Add a non-unique index only if no index already matches the exact column list.
CREATE PROCEDURE nf_add_idx_cols(
  IN p_table VARCHAR(64),
  IN p_name  VARCHAR(64),
  IN p_cols  VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM (
      SELECT INDEX_NAME,
             GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX SEPARATOR ',') AS cols
      FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME   = p_table
      GROUP BY INDEX_NAME
    ) idx
    WHERE idx.cols = REPLACE(p_cols, ' ', '')
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', p_table, '` ADD INDEX `', p_name, '` (', p_cols, ')');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

-- Add a UNIQUE constraint only if no unique index already matches the exact column list.
CREATE PROCEDURE nf_add_unique_cols(
  IN p_table VARCHAR(64),
  IN p_name  VARCHAR(64),
  IN p_cols  VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM (
      SELECT INDEX_NAME,
             GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX SEPARATOR ',') AS cols
      FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME   = p_table
        AND NON_UNIQUE   = 0
      GROUP BY INDEX_NAME
    ) idx
    WHERE idx.cols = REPLACE(p_cols, ' ', '')
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', p_table, '` ADD CONSTRAINT `', p_name, '` UNIQUE (', p_cols, ')');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

-- Add a FOREIGN KEY constraint only if no FK already maps the exact columns and referenced table.
CREATE PROCEDURE nf_add_fk(
  IN p_table     VARCHAR(64),
  IN p_name      VARCHAR(64),
  IN p_cols      VARCHAR(255),
  IN p_ref_table VARCHAR(64),
  IN p_ref_cols  VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM (
      SELECT CONSTRAINT_NAME,
             REFERENCED_TABLE_NAME,
             GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION SEPARATOR ',') AS cols
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME   = p_table
        AND REFERENCED_TABLE_NAME IS NOT NULL
      GROUP BY CONSTRAINT_NAME, REFERENCED_TABLE_NAME
    ) fk
    WHERE fk.REFERENCED_TABLE_NAME = p_ref_table
      AND fk.cols = REPLACE(p_cols, ' ', '')
  ) THEN
    SET @sql = CONCAT(
      'ALTER TABLE `', p_table, '` ADD CONSTRAINT `', p_name,
      '` FOREIGN KEY (', p_cols, ') REFERENCES `', p_ref_table, '` (', p_ref_cols, ')'
    );
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

-- Add a CHECK constraint only if no constraint with that name exists.
CREATE PROCEDURE nf_add_check(
  IN p_table VARCHAR(64),
  IN p_name  VARCHAR(64),
  IN p_expr  TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME        = p_table
      AND CONSTRAINT_TYPE   = 'CHECK'
      AND CONSTRAINT_NAME   = p_name
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', p_table, '` ADD CONSTRAINT `', p_name, '` CHECK (', p_expr, ')');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

DELIMITER ;

-- =====================================================================
-- 1. CLIENTS
-- =====================================================================
CALL nf_add_col('clients', 'phone',                 'VARCHAR(20) NULL');
CALL nf_add_col('clients', 'gender',                'VARCHAR(20) NULL');
CALL nf_add_col('clients', 'target_weight_kg',      'DECIMAL(5,2) NULL');
CALL nf_add_col('clients', 'activity_level',        'VARCHAR(50) NULL');
CALL nf_add_col('clients', 'dietary_preference',    'VARCHAR(50) NULL');
CALL nf_add_col('clients', 'food_allergies',        'TEXT NULL');
CALL nf_add_col('clients', 'food_dislikes',         'TEXT NULL');
CALL nf_add_col('clients', 'daily_budget',          'DECIMAL(10,2) NULL');
CALL nf_add_col('clients', 'preferred_cuisine',     'VARCHAR(80) NULL');
CALL nf_add_col('clients', 'daily_water_target_ml', 'INT NULL');
CALL nf_add_col('clients', 'created_at',            'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_add_col('clients', 'updated_at',            'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

-- Align types & nullability with schema.sql and Entities.java
CALL nf_mod_col('clients', 'full_name',             'VARCHAR(100) NOT NULL');
CALL nf_mod_col('clients', 'email',                 'VARCHAR(150) NOT NULL');
CALL nf_mod_col('clients', 'phone',                 'VARCHAR(20) NULL');
CALL nf_mod_col('clients', 'date_of_birth',         'DATE NOT NULL');
CALL nf_mod_col('clients', 'gender',                'VARCHAR(20) NULL');
CALL nf_mod_col('clients', 'height_cm',             'DECIMAL(5,2) NOT NULL');
CALL nf_mod_col('clients', 'weight_kg',             'DECIMAL(5,2) NOT NULL');
CALL nf_mod_col('clients', 'target_weight_kg',      'DECIMAL(5,2) NULL');
CALL nf_mod_col('clients', 'fitness_goal',          'VARCHAR(50) NOT NULL');
CALL nf_mod_col('clients', 'activity_level',        'VARCHAR(50) NULL');
CALL nf_mod_col('clients', 'dietary_preference',    'VARCHAR(50) NULL');
CALL nf_mod_col('clients', 'food_allergies',        'TEXT NULL');
CALL nf_mod_col('clients', 'food_dislikes',         'TEXT NULL');
CALL nf_mod_col('clients', 'daily_budget',          'DECIMAL(10,2) NULL');
CALL nf_mod_col('clients', 'preferred_cuisine',     'VARCHAR(80) NULL');
CALL nf_mod_col('clients', 'daily_water_target_ml', 'INT NULL');
CALL nf_mod_col('clients', 'created_at',            'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_mod_col('clients', 'updated_at',            'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_add_unique_cols('clients', 'uq_clients_email', 'email');
CALL nf_add_check('clients', 'chk_clients_height_pos',       'height_cm > 0');
CALL nf_add_check('clients', 'chk_clients_weight_pos',       'weight_kg > 0');
CALL nf_add_check('clients', 'chk_clients_target_wt_pos',    'target_weight_kg > 0');
CALL nf_add_check('clients', 'chk_clients_budget_nonneg',    'daily_budget >= 0');
CALL nf_add_check('clients', 'chk_clients_water_target_pos', 'daily_water_target_ml > 0');

-- =====================================================================
-- 2. DIET_PLANS
-- =====================================================================
CALL nf_add_col('diet_plans', 'protein_g',            'DECIMAL(7,2) NULL');
CALL nf_add_col('diet_plans', 'carbohydrates_g',      'DECIMAL(7,2) NULL');
CALL nf_add_col('diet_plans', 'fats_g',               'DECIMAL(7,2) NULL');
CALL nf_add_col('diet_plans', 'breakfast',            'TEXT NULL');
CALL nf_add_col('diet_plans', 'lunch',                'TEXT NULL');
CALL nf_add_col('diet_plans', 'snacks',               'TEXT NULL');
CALL nf_add_col('diet_plans', 'dinner',               'TEXT NULL');
CALL nf_add_col('diet_plans', 'notes',                'TEXT NULL');
CALL nf_add_col('diet_plans', 'generation_type',      'VARCHAR(10) NULL');
CALL nf_add_col('diet_plans', 'is_approved',          'TINYINT(1) NULL');
CALL nf_add_col('diet_plans', 'estimated_daily_cost', 'DECIMAL(10,2) NULL');
CALL nf_add_col('diet_plans', 'ai_recommendations',   'TEXT NULL');
CALL nf_add_col('diet_plans', 'created_at',           'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_add_col('diet_plans', 'updated_at',           'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

-- Backfill safe defaults for existing diet_plans rows before NOT NULL
UPDATE diet_plans SET generation_type = 'MANUAL' WHERE generation_type IS NULL OR generation_type = '';
UPDATE diet_plans SET is_approved     = 1        WHERE is_approved IS NULL;

-- Align types & nullability with schema.sql and Entities.java
CALL nf_mod_col('diet_plans', 'client_id',            'BIGINT NOT NULL');
CALL nf_mod_col('diet_plans', 'plan_name',            'VARCHAR(100) NOT NULL');
CALL nf_mod_col('diet_plans', 'daily_calories',       'INT NOT NULL');
CALL nf_mod_col('diet_plans', 'protein_g',            'DECIMAL(7,2) NULL');
CALL nf_mod_col('diet_plans', 'carbohydrates_g',      'DECIMAL(7,2) NULL');
CALL nf_mod_col('diet_plans', 'fats_g',               'DECIMAL(7,2) NULL');
CALL nf_mod_col('diet_plans', 'breakfast',            'TEXT NULL');
CALL nf_mod_col('diet_plans', 'lunch',                'TEXT NULL');
CALL nf_mod_col('diet_plans', 'snacks',               'TEXT NULL');
CALL nf_mod_col('diet_plans', 'dinner',               'TEXT NULL');
CALL nf_mod_col('diet_plans', 'start_date',           'DATE NOT NULL');
CALL nf_mod_col('diet_plans', 'end_date',             'DATE NOT NULL');
CALL nf_mod_col('diet_plans', 'notes',                'TEXT NULL');
CALL nf_mod_col('diet_plans', 'generation_type',      'VARCHAR(10) NOT NULL');
CALL nf_mod_col('diet_plans', 'is_approved',          'TINYINT(1) NOT NULL');
CALL nf_mod_col('diet_plans', 'estimated_daily_cost', 'DECIMAL(10,2) NULL');
CALL nf_mod_col('diet_plans', 'ai_recommendations',   'TEXT NULL');
CALL nf_mod_col('diet_plans', 'created_at',           'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_mod_col('diet_plans', 'updated_at',           'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_add_unique_cols('diet_plans', 'uq_diet_plans_client_plan', 'client_id,plan_id');
CALL nf_add_idx_cols('diet_plans', 'idx_diet_plans_client_dates', 'client_id,start_date,end_date');
CALL nf_add_fk('diet_plans', 'fk_diet_plans_client', 'client_id', 'clients', 'client_id');

CALL nf_add_check('diet_plans', 'chk_diet_plans_cal_pos',       'daily_calories > 0');
CALL nf_add_check('diet_plans', 'chk_diet_plans_protein_nn',    'protein_g >= 0');
CALL nf_add_check('diet_plans', 'chk_diet_plans_carbs_nn',      'carbohydrates_g >= 0');
CALL nf_add_check('diet_plans', 'chk_diet_plans_fats_nn',       'fats_g >= 0');
CALL nf_add_check('diet_plans', 'chk_diet_plans_cost_nn',       'estimated_daily_cost >= 0');
CALL nf_add_check('diet_plans', 'chk_diet_plans_date_order',    'start_date <= end_date');

-- =====================================================================
-- 3. MEAL_LOGS
-- =====================================================================
CALL nf_add_col('meal_logs', 'plan_id',         'BIGINT NULL');
CALL nf_add_col('meal_logs', 'protein_g',       'DECIMAL(7,2) NULL');
CALL nf_add_col('meal_logs', 'carbohydrates_g', 'DECIMAL(7,2) NULL');
CALL nf_add_col('meal_logs', 'fats_g',          'DECIMAL(7,2) NULL');
CALL nf_add_col('meal_logs', 'meal_time',       'TIME NULL');
CALL nf_add_col('meal_logs', 'notes',           'TEXT NULL');
CALL nf_add_col('meal_logs', 'entry_type',      'VARCHAR(12) NULL');
CALL nf_add_col('meal_logs', 'is_verified',     'TINYINT(1) NULL');
CALL nf_add_col('meal_logs', 'fiber_g',         'DECIMAL(7,2) NULL');
CALL nf_add_col('meal_logs', 'sugar_g',         'DECIMAL(7,2) NULL');
CALL nf_add_col('meal_logs', 'request_id',      'VARCHAR(36) NULL');
CALL nf_add_col('meal_logs', 'item_no',         'INT NULL');
CALL nf_add_col('meal_logs', 'created_at',      'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_add_col('meal_logs', 'updated_at',      'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

-- Backfill safe defaults for existing meal_logs rows before NOT NULL / UNIQUE
UPDATE meal_logs SET entry_type  = 'MANUAL' WHERE entry_type IS NULL OR entry_type = '';
UPDATE meal_logs SET is_verified = 1        WHERE is_verified IS NULL;
UPDATE meal_logs SET request_id  = UUID()   WHERE request_id IS NULL OR request_id = '';
UPDATE meal_logs SET item_no     = 1        WHERE item_no IS NULL;

-- Align types & nullability with schema.sql and Entities.java
CALL nf_mod_col('meal_logs', 'client_id',       'BIGINT NOT NULL');
CALL nf_mod_col('meal_logs', 'plan_id',         'BIGINT NULL');
CALL nf_mod_col('meal_logs', 'meal_type',       'VARCHAR(30) NOT NULL');
CALL nf_mod_col('meal_logs', 'food_name',       'VARCHAR(150) NOT NULL');
CALL nf_mod_col('meal_logs', 'quantity',        'VARCHAR(50) NOT NULL');
CALL nf_mod_col('meal_logs', 'calories',        'INT NOT NULL');
CALL nf_mod_col('meal_logs', 'protein_g',       'DECIMAL(7,2) NULL');
CALL nf_mod_col('meal_logs', 'carbohydrates_g', 'DECIMAL(7,2) NULL');
CALL nf_mod_col('meal_logs', 'fats_g',          'DECIMAL(7,2) NULL');
CALL nf_mod_col('meal_logs', 'meal_date',       'DATE NOT NULL');
CALL nf_mod_col('meal_logs', 'meal_time',       'TIME NULL');
CALL nf_mod_col('meal_logs', 'notes',           'TEXT NULL');
CALL nf_mod_col('meal_logs', 'entry_type',      'VARCHAR(12) NOT NULL');
CALL nf_mod_col('meal_logs', 'is_verified',     'TINYINT(1) NOT NULL');
CALL nf_mod_col('meal_logs', 'fiber_g',         'DECIMAL(7,2) NULL');
CALL nf_mod_col('meal_logs', 'sugar_g',         'DECIMAL(7,2) NULL');
-- Important: Entities.java maps requestId as String -> Hibernate validates VARCHAR(36), not CHAR(36)
CALL nf_mod_col('meal_logs', 'request_id',      'VARCHAR(36) NOT NULL');
CALL nf_mod_col('meal_logs', 'item_no',         'INT NOT NULL');
CALL nf_mod_col('meal_logs', 'created_at',      'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_mod_col('meal_logs', 'updated_at',      'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_add_idx_cols('meal_logs', 'idx_meal_logs_client_date', 'client_id,meal_date');
CALL nf_add_idx_cols('meal_logs', 'idx_meal_logs_meal_date',   'meal_date');
CALL nf_add_unique_cols('meal_logs', 'uq_meal_logs_request_item', 'request_id,item_no');
CALL nf_add_fk('meal_logs', 'fk_meal_logs_client', 'client_id', 'clients', 'client_id');
CALL nf_add_fk('meal_logs', 'fk_meal_logs_client_plan', 'client_id,plan_id', 'diet_plans', 'client_id,plan_id');

CALL nf_add_check('meal_logs', 'chk_meal_logs_cal_nn',     'calories >= 0');
CALL nf_add_check('meal_logs', 'chk_meal_logs_protein_nn', 'protein_g >= 0');
CALL nf_add_check('meal_logs', 'chk_meal_logs_carbs_nn',   'carbohydrates_g >= 0');
CALL nf_add_check('meal_logs', 'chk_meal_logs_fats_nn',    'fats_g >= 0');
CALL nf_add_check('meal_logs', 'chk_meal_logs_fiber_nn',   'fiber_g >= 0');
CALL nf_add_check('meal_logs', 'chk_meal_logs_sugar_nn',   'sugar_g >= 0');
CALL nf_add_check('meal_logs', 'chk_meal_logs_entry_type', "entry_type IN ('MANUAL','TEXT','IMAGE','LABEL')");

-- =====================================================================
-- 4. WEIGHT_LOGS
-- =====================================================================
CALL nf_add_col('weight_logs', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_add_col('weight_logs', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_mod_col('weight_logs', 'client_id',     'BIGINT NOT NULL');
CALL nf_mod_col('weight_logs', 'weight_kg',     'DECIMAL(5,2) NOT NULL');
CALL nf_mod_col('weight_logs', 'recorded_date', 'DATE NOT NULL');
CALL nf_mod_col('weight_logs', 'created_at',    'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_mod_col('weight_logs', 'updated_at',    'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_add_unique_cols('weight_logs', 'uq_weight_logs_client_date', 'client_id,recorded_date');
CALL nf_add_fk('weight_logs', 'fk_weight_logs_client', 'client_id', 'clients', 'client_id');
CALL nf_add_check('weight_logs', 'chk_weight_logs_weight_pos', 'weight_kg > 0');

-- =====================================================================
-- 5. WATER_LOGS
-- =====================================================================
CALL nf_add_col('water_logs', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_add_col('water_logs', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_mod_col('water_logs', 'client_id',   'BIGINT NOT NULL');
CALL nf_mod_col('water_logs', 'quantity_ml', 'INT NOT NULL');
CALL nf_mod_col('water_logs', 'recorded_at', 'DATETIME NOT NULL');
CALL nf_mod_col('water_logs', 'created_at',  'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL nf_mod_col('water_logs', 'updated_at',  'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL nf_add_idx_cols('water_logs', 'idx_water_logs_client_recorded', 'client_id,recorded_at');
CALL nf_add_fk('water_logs', 'fk_water_logs_client', 'client_id', 'clients', 'client_id');
CALL nf_add_check('water_logs', 'chk_water_logs_qty_pos', 'quantity_ml > 0');

-- =====================================================================
-- CLEAN UP TEMPORARY HELPER PROCEDURES
-- =====================================================================
DROP PROCEDURE IF EXISTS nf_add_col;
DROP PROCEDURE IF EXISTS nf_mod_col;
DROP PROCEDURE IF EXISTS nf_add_idx_cols;
DROP PROCEDURE IF EXISTS nf_add_unique_cols;
DROP PROCEDURE IF EXISTS nf_add_fk;
DROP PROCEDURE IF EXISTS nf_add_check;

-- =====================================================================
-- VERIFY FINAL SCHEMA (read-only)
-- =====================================================================
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('clients', 'diet_plans', 'meal_logs', 'weight_logs', 'water_logs')
ORDER BY TABLE_NAME, ORDINAL_POSITION;
