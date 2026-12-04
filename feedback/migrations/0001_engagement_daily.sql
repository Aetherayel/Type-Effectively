CREATE TABLE IF NOT EXISTS engagement_daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL CHECK(event IN ('view_direct','view_reddit','view_search','view_shared','view_other','personal_build','sample_build','shared_build','card_export','trained_export','share_copy','prompt_copy','feedback_confirmed')),
  n INTEGER NOT NULL CHECK(n BETWEEN 0 AND 10000),
  PRIMARY KEY (day,event)
) WITHOUT ROWID;
