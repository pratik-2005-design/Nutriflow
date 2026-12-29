CREATE DATABASE IF NOT EXISTS fitness_diet_db CHARACTER SET utf8mb4;
USE fitness_diet_db;
SET time_zone='+05:30';

CREATE TABLE IF NOT EXISTS clients (
  client_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(20),
  date_of_birth DATE NOT NULL,
  gender VARCHAR(20),
  height_cm DECIMAL(5,2) NOT NULL CHECK (height_cm > 0),
  weight_kg DECIMAL(5,2) NOT NULL CHECK (weight_kg > 0),
  target_weight_kg DECIMAL(5,2) CHECK (target_weight_kg > 0),
  fitness_goal VARCHAR(50) NOT NULL,
  activity_level VARCHAR(50),
  dietary_preference VARCHAR(50),
  food_allergies TEXT,
  food_dislikes TEXT,
  daily_budget DECIMAL(10,2) CHECK (daily_budget >= 0),
  preferred_cuisine VARCHAR(80),
  daily_water_target_ml INT CHECK (daily_water_target_ml > 0),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS diet_plans (
  plan_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_id BIGINT NOT NULL,
  plan_name VARCHAR(100) NOT NULL,
  daily_calories INT NOT NULL CHECK (daily_calories > 0),
  protein_g DECIMAL(7,2) CHECK (protein_g >= 0),
  carbohydrates_g DECIMAL(7,2) CHECK (carbohydrates_g >= 0),
  fats_g DECIMAL(7,2) CHECK (fats_g >= 0),
  breakfast TEXT,
  lunch TEXT,
  snacks TEXT,
  dinner TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  notes TEXT,
  generation_type VARCHAR(10) NOT NULL,
  is_approved BOOLEAN NOT NULL,
  estimated_daily_cost DECIMAL(10,2) CHECK (estimated_daily_cost >= 0),
  ai_recommendations TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY(client_id) REFERENCES clients(client_id),
  UNIQUE(client_id,plan_id),
  INDEX(client_id,start_date,end_date),
  CHECK(start_date<=end_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meal_logs (
  log_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_id BIGINT NOT NULL,
  plan_id BIGINT,
  meal_type VARCHAR(30) NOT NULL,
  food_name VARCHAR(150) NOT NULL,
  quantity VARCHAR(50) NOT NULL,
  calories INT NOT NULL CHECK (calories >= 0),
  protein_g DECIMAL(7,2) CHECK (protein_g >= 0),
  carbohydrates_g DECIMAL(7,2) CHECK (carbohydrates_g >= 0),
  fats_g DECIMAL(7,2) CHECK (fats_g >= 0),
  meal_date DATE NOT NULL,
  meal_time TIME,
  notes TEXT,
  entry_type VARCHAR(12) NOT NULL,
  is_verified BOOLEAN NOT NULL,
  fiber_g DECIMAL(7,2) CHECK (fiber_g >= 0),
  sugar_g DECIMAL(7,2) CHECK (sugar_g >= 0),
  request_id VARCHAR(36) NOT NULL,
  item_no INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY(client_id) REFERENCES clients(client_id),
  FOREIGN KEY(client_id,plan_id) REFERENCES diet_plans(client_id,plan_id),
  INDEX(client_id,meal_date),
  INDEX(meal_date),
  UNIQUE(request_id,item_no),
  CHECK(entry_type IN ('MANUAL','TEXT','IMAGE','LABEL'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS weight_logs (
  weight_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_id BIGINT NOT NULL,
  weight_kg DECIMAL(5,2) NOT NULL CHECK (weight_kg > 0),
  recorded_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY(client_id) REFERENCES clients(client_id),
  UNIQUE(client_id,recorded_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS water_logs (
  water_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_id BIGINT NOT NULL,
  quantity_ml INT NOT NULL CHECK (quantity_ml > 0),
  recorded_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY(client_id) REFERENCES clients(client_id),
  INDEX(client_id,recorded_at)
) ENGINE=InnoDB;
