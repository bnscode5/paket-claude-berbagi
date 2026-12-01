UPDATE `exams` SET `essay_max` = 6 WHERE `subject` = 'Bahasa Indonesia';
--> statement-breakpoint
UPDATE `results` SET `essay_scores_json` = '[0,2,2,2,0]', `notes` = 'Lembar sampel uji scan. Esai diskalakan proporsional dari skala 3 ke skala 6 per revisi skema Bahasa (PG 35 x 2 = 70 + esai 5 x 6 = 30, total tepat 100 tanpa normalisasi).' WHERE `essay_scores_json` = '[0,1,1,1,0]';
