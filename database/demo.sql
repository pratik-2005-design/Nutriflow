USE fitness_diet_db;
SET time_zone='+05:30';
SET @client=1;
SET @day=CURDATE();
-- Run the SELECTs after each UI change in an autocommit session.
SELECT plan_id,plan_name,generation_type,daily_calories FROM diet_plans
 WHERE client_id=@client AND is_approved AND @day BETWEEN start_date AND end_date;
SELECT log_id,plan_id,food_name,calories,entry_type FROM meal_logs
 WHERE client_id=@client AND meal_date=@day ORDER BY log_id DESC;
SELECT COUNT(*) AS food_entries,COALESCE(SUM(calories),0) AS kcal FROM meal_logs
 WHERE client_id=@client AND meal_date=@day;
-- Baseline, cancel, save +250, edit to +300, then delete the demonstration food.
