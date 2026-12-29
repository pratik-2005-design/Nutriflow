package com.fitness.dietmanager;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;

@Entity
@Table(name = "clients")
class Client {

  @Transient
  public double bmi;

  @Transient
  public DietPlan activePlan;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long clientId;

  @NotBlank
  @Size(max = 100)
  public String fullName;

  @NotBlank
  @Size(max = 150)
  @Email
  public String email;

  @Size(max = 20)
  public String phone;

  @NotNull
  @Past
  public LocalDate dateOfBirth;

  @Size(max = 20)
  public String gender;

  @NotNull
  @Positive
  @Digits(integer = 3, fraction = 2)
  public BigDecimal heightCm;

  @NotNull
  @Positive
  @Digits(integer = 3, fraction = 2)
  public BigDecimal weightKg;

  @Positive
  @Digits(integer = 3, fraction = 2)
  public BigDecimal targetWeightKg;

  @NotBlank
  @Size(max = 50)
  public String fitnessGoal;

  @Size(max = 50)
  public String activityLevel;

  @Size(max = 50)
  public String dietaryPreference;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String foodAllergies;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String foodDislikes;

  @PositiveOrZero
  @Digits(integer = 8, fraction = 2)
  public BigDecimal dailyBudget;

  @Size(max = 80)
  public String preferredCuisine;

  @Positive
  public Integer dailyWaterTargetMl;
}

@Entity
@Table(name = "diet_plans")
class DietPlan {

  @Transient
  public String status;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long planId;

  @NotNull
  public Long clientId;

  @NotBlank
  @Size(max = 100)
  public String planName;

  @NotNull
  @Positive
  public Integer dailyCalories;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "protein_g")
  public BigDecimal proteinG;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "carbohydrates_g")
  public BigDecimal carbohydratesG;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "fats_g")
  public BigDecimal fatsG;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String breakfast;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String lunch;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String snacks;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String dinner;

  @NotNull
  public LocalDate startDate;

  @NotNull
  public LocalDate endDate;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String notes;

  @NotBlank
  @Size(max = 10)
  public String generationType;

  @NotNull
  public Boolean isApproved;

  @PositiveOrZero
  @Digits(integer = 8, fraction = 2)
  public BigDecimal estimatedDailyCost;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String aiRecommendations;
}

@Entity
@Table(name = "meal_logs")
class MealLog {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long logId;

  @NotNull
  public Long clientId;

  public Long planId;

  @NotBlank
  @Size(max = 30)
  public String mealType;

  @NotBlank
  @Size(max = 150)
  public String foodName;

  @NotBlank
  @Size(max = 50)
  public String quantity;

  @NotNull
  @PositiveOrZero
  public Integer calories;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "protein_g")
  public BigDecimal proteinG;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "carbohydrates_g")
  public BigDecimal carbohydratesG;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "fats_g")
  public BigDecimal fatsG;

  @NotNull
  public LocalDate mealDate;

  public LocalTime mealTime;

  @Size(max = 12000)
  @Column(columnDefinition = "TEXT")
  public String notes;

  @NotBlank
  @Size(max = 12)
  public String entryType;

  @NotNull
  public Boolean isVerified;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "fiber_g")
  public BigDecimal fiberG;

  @PositiveOrZero
  @Digits(integer = 5, fraction = 2)
  @Column(name = "sugar_g")
  public BigDecimal sugarG;

  public String requestId;
  public Integer itemNo;
}

@Entity
@Table(name = "weight_logs")
class WeightLog {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long weightId;

  @NotNull
  public Long clientId;

  @NotNull
  @Positive
  @Digits(integer = 3, fraction = 2)
  public BigDecimal weightKg;

  @NotNull
  public LocalDate recordedDate;
}

@Entity
@Table(name = "water_logs")
class WaterLog {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long waterId;

  @NotNull
  public Long clientId;

  @NotNull
  @Positive
  public Integer quantityMl;

  @NotNull
  public LocalDateTime recordedAt;
}
