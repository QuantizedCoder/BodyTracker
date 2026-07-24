-- One goal per (subject, metric): the goals feature upserts on this pair.
-- The goal table was reserved-but-unused before this feature, so existing
-- databases contain no rows that could violate the new constraint.
CREATE UNIQUE INDEX "goal_subject_id_metric_key_key" ON "goal"("subject_id", "metric_key");
