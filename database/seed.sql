USE fitness_diet_db;
SET time_zone='+05:30';
START TRANSACTION;
INSERT INTO clients (full_name,email,date_of_birth,height_cm,weight_kg,target_weight_kg,fitness_goal,dietary_preference,daily_budget,preferred_cuisine,daily_water_target_ml) VALUES
('Ananya Rao','ananya@example.test','1990-03-12',166,64,60,'Fat loss','Vegetarian',400,'Indian',2500),
('Rohan Mehta','rohan@example.test','1991-03-12',167,65,70,'Muscle gain','Vegetarian',400,'Indian',2500),
('Meera Nair','meera@example.test','1992-03-12',168,66,66,'Maintenance','Vegetarian',400,'Indian',2500),
('Kabir Sharma','kabir@example.test','1993-03-12',169,67,60,'Fat loss','Vegetarian',400,'Indian',2500),
('Aditi Joshi','aditi@example.test','1994-03-12',170,68,70,'Muscle gain','Vegetarian',400,'Indian',2500),
('Arjun Patel','arjun@example.test','1995-03-12',171,69,66,'Maintenance','Vegetarian',400,'Indian',2500),
('Isha Shah','isha@example.test','1996-03-12',172,70,60,'Fat loss','Vegetarian',400,'Indian',2500),
('Vikram Singh','vikram@example.test','1997-03-12',173,71,70,'Muscle gain','Vegetarian',400,'Indian',2500),
('Diya Kapoor','diya@example.test','1998-03-12',174,72,66,'Maintenance','Vegetarian',400,'Indian',2500),
('Neel Das','neel@example.test','1999-03-12',175,73,60,'Fat loss','Vegetarian',400,'Indian',2500);
INSERT INTO diet_plans(client_id,plan_name,daily_calories,protein_g,carbohydrates_g,fats_g,breakfast,lunch,snacks,dinner,start_date,end_date,generation_type,is_approved)
SELECT client_id,'Balanced Indian menu',2000,110,250,62,'2 idlis with sambar','Dal, rice and salad','Curd and fruit','2 rotis with paneer',CURDATE()+INTERVAL IF(client_id=9,2,IF(client_id=1,-3,-20)) DAY,CURDATE()+INTERVAL IF(client_id=8,-1,20) DAY,'MANUAL',1 FROM clients WHERE client_id<=9;
INSERT INTO diet_plans(client_id,plan_name,daily_calories,start_date,end_date,generation_type,is_approved) VALUES(1,'Starter menu',1800,CURDATE()-INTERVAL 14 DAY,CURDATE()-INTERVAL 4 DAY,'MANUAL',1);
INSERT INTO weight_logs(client_id,recorded_date,weight_kg)
SELECT client_id,CURDATE()-INTERVAL n DAY,weight_kg+n*0.1 FROM clients CROSS JOIN (SELECT 0 n UNION SELECT 3 UNION SELECT 7 UNION SELECT 12 UNION SELECT 18) d;
INSERT INTO water_logs(client_id,recorded_at,quantity_ml)
SELECT client_id,UTC_TIMESTAMP()-INTERVAL n DAY,IF(n=0,1500,2000) FROM clients CROSS JOIN (SELECT 0 n UNION SELECT 1 UNION SELECT 2) d;
INSERT INTO meal_logs(client_id,plan_id,meal_date,meal_type,meal_time,food_name,quantity,calories,protein_g,carbohydrates_g,fats_g,entry_type,is_verified,request_id,item_no)
SELECT c.client_id,p.plan_id,d.dt,f.slot,f.tm,f.food,f.qty,f.kcal+d.extra,f.pro,f.carb,f.fat,'MANUAL',1,UUID(),0
FROM clients c CROSS JOIN (
SELECT CURDATE()-INTERVAL n DAY dt,CASE n WHEN 2 THEN 120 WHEN 3 THEN -20 WHEN 5 THEN 40 WHEN 6 THEN -45 ELSE 0 END extra FROM (SELECT 0 n UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 5 UNION SELECT 6) days_back
) d CROSS JOIN (
SELECT 'Breakfast' slot,'08:30' tm,'Masala oats' food,'1 bowl' qty,340 kcal,14 pro,46 carb,11 fat
UNION SELECT 'Breakfast','08:30','Banana','1 medium',105,1,27,0
UNION SELECT 'Lunch','13:15','Paneer rice bowl','1 bowl',680,42,78,22
UNION SELECT 'Snacks','16:00','Greek yogurt','200 g',215,20,19,6
UNION SELECT 'Dinner','20:00','Dal and roti','1 plate',520,26,72,14
) f LEFT JOIN diet_plans p ON p.client_id=c.client_id AND d.dt BETWEEN p.start_date AND p.end_date
WHERE c.client_id<=7 AND (dt<CURDATE() OR slot<>'Dinner');
COMMIT;
