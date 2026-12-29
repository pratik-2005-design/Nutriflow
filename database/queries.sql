USE fitness_diet_db;
SET time_zone='+05:30';
SELECT c.full_name,p.plan_name,CASE WHEN p.plan_id IS NULL THEN 'missing'
 WHEN CURDATE()<start_date THEN 'upcoming' WHEN CURDATE()>end_date THEN 'expired'
 ELSE 'active' END AS status FROM clients c LEFT JOIN diet_plans p USING(client_id);
SELECT c.full_name, m.meal_date, SUM(m.calories) AS kcal, p.daily_calories AS target
 FROM clients c JOIN meal_logs m USING(client_id) JOIN diet_plans p ON p.client_id=c.client_id
 AND p.is_approved AND m.meal_date BETWEEN p.start_date AND p.end_date
 GROUP BY c.client_id,m.meal_date,p.plan_id HAVING SUM(m.calories)>p.daily_calories;
SELECT full_name FROM clients c WHERE NOT EXISTS(SELECT 1 FROM diet_plans p
 WHERE p.client_id=c.client_id AND is_approved AND CURDATE() BETWEEN start_date AND end_date);
START TRANSACTION;
SELECT client_id FROM clients WHERE client_id=1 FOR UPDATE;
SELECT plan_id FROM diet_plans WHERE client_id=1 AND is_approved AND start_date<=CURDATE()+INTERVAL 6 DAY AND end_date>=CURDATE();
ROLLBACK;
