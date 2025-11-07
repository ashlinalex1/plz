-- Activity Tracker Database Schema for Supabase
-- Run this SQL in your Supabase SQL Editor

-- Enable Row Level Security (RLS) for all tables
-- This ensures data privacy and security

-- 1. Activity Logs Table (Raw Data)
-- Stores every 5-second activity snapshot
CREATE TABLE IF NOT EXISTS activity_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    app_name TEXT NOT NULL,
    window_title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('study', 'entertainment', 'others', 'work', 'social', 'productivity', 'gaming')),
    duration_seconds INTEGER NOT NULL DEFAULT 5,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Daily Summary Table (Daily Aggregates)
-- Auto-calculated daily statistics
CREATE TABLE IF NOT EXISTS daily_summary (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    study_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    entertainment_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    others_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    work_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    social_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    productivity_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    gaming_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    study_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    entertainment_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    others_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    most_used_app TEXT,
    total_activities INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, date)
);

-- 3. Weekly Summary Table (Weekly Aggregates)
-- Auto-calculated weekly statistics
CREATE TABLE IF NOT EXISTS weekly_summary (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    week_start_date DATE NOT NULL,
    week_end_date DATE NOT NULL,
    year INTEGER NOT NULL,
    week_number INTEGER NOT NULL,
    study_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    entertainment_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    others_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    work_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    social_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    productivity_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    gaming_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    study_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    entertainment_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    others_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
    avg_daily_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    most_productive_day DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, year, week_number)
);

-- 4. App Usage Table (Application Statistics)
-- Tracks usage by application
CREATE TABLE IF NOT EXISTS app_usage (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    app_name TEXT NOT NULL,
    category TEXT NOT NULL,
    usage_count INTEGER NOT NULL DEFAULT 0,
    total_minutes DECIMAL(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, date, app_name)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_date ON activity_logs(user_id, date);
CREATE INDEX IF NOT EXISTS idx_activity_logs_timestamp ON activity_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_activity_logs_category ON activity_logs(category);
CREATE INDEX IF NOT EXISTS idx_daily_summary_user_date ON daily_summary(user_id, date);
CREATE INDEX IF NOT EXISTS idx_weekly_summary_user_week ON weekly_summary(user_id, year, week_number);
CREATE INDEX IF NOT EXISTS idx_app_usage_user_date ON app_usage(user_id, date);

-- Enable Row Level Security
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_usage ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Users can only access their own data
CREATE POLICY "Users can view their own activity logs" ON activity_logs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own activity logs" ON activity_logs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own activity logs" ON activity_logs
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own activity logs" ON activity_logs
    FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own daily summary" ON daily_summary
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own daily summary" ON daily_summary
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own daily summary" ON daily_summary
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own weekly summary" ON weekly_summary
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own weekly summary" ON weekly_summary
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own weekly summary" ON weekly_summary
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own app usage" ON app_usage
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own app usage" ON app_usage
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own app usage" ON app_usage
    FOR UPDATE USING (auth.uid() = user_id);

-- Function to update daily summary when activity logs are inserted
CREATE OR REPLACE FUNCTION update_daily_summary()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert or update daily summary
    INSERT INTO daily_summary (
        user_id, 
        date,
        study_minutes,
        entertainment_minutes,
        others_minutes,
        work_minutes,
        social_minutes,
        productivity_minutes,
        gaming_minutes,
        total_minutes,
        study_percentage,
        entertainment_percentage,
        others_percentage,
        total_activities,
        most_used_app
    )
    SELECT 
        NEW.user_id,
        NEW.date,
        COALESCE(SUM(CASE WHEN category = 'study' THEN duration_seconds END) / 60.0, 0) as study_minutes,
        COALESCE(SUM(CASE WHEN category = 'entertainment' THEN duration_seconds END) / 60.0, 0) as entertainment_minutes,
        COALESCE(SUM(CASE WHEN category = 'others' THEN duration_seconds END) / 60.0, 0) as others_minutes,
        COALESCE(SUM(CASE WHEN category = 'work' THEN duration_seconds END) / 60.0, 0) as work_minutes,
        COALESCE(SUM(CASE WHEN category = 'social' THEN duration_seconds END) / 60.0, 0) as social_minutes,
        COALESCE(SUM(CASE WHEN category = 'productivity' THEN duration_seconds END) / 60.0, 0) as productivity_minutes,
        COALESCE(SUM(CASE WHEN category = 'gaming' THEN duration_seconds END) / 60.0, 0) as gaming_minutes,
        COALESCE(SUM(duration_seconds) / 60.0, 0) as total_minutes,
        CASE 
            WHEN SUM(duration_seconds) > 0 THEN 
                ROUND((SUM(CASE WHEN category = 'study' THEN duration_seconds END) * 100.0 / SUM(duration_seconds))::numeric, 2)
            ELSE 0 
        END as study_percentage,
        CASE 
            WHEN SUM(duration_seconds) > 0 THEN 
                ROUND((SUM(CASE WHEN category = 'entertainment' THEN duration_seconds END) * 100.0 / SUM(duration_seconds))::numeric, 2)
            ELSE 0 
        END as entertainment_percentage,
        CASE 
            WHEN SUM(duration_seconds) > 0 THEN 
                ROUND((SUM(CASE WHEN category = 'others' THEN duration_seconds END) * 100.0 / SUM(duration_seconds))::numeric, 2)
            ELSE 0 
        END as others_percentage,
        COUNT(*) as total_activities,
        (
            SELECT app_name 
            FROM activity_logs 
            WHERE user_id = NEW.user_id AND date = NEW.date 
            GROUP BY app_name 
            ORDER BY COUNT(*) DESC 
            LIMIT 1
        ) as most_used_app
    FROM activity_logs 
    WHERE user_id = NEW.user_id AND date = NEW.date
    GROUP BY user_id, date
    ON CONFLICT (user_id, date) 
    DO UPDATE SET
        study_minutes = EXCLUDED.study_minutes,
        entertainment_minutes = EXCLUDED.entertainment_minutes,
        others_minutes = EXCLUDED.others_minutes,
        work_minutes = EXCLUDED.work_minutes,
        social_minutes = EXCLUDED.social_minutes,
        productivity_minutes = EXCLUDED.productivity_minutes,
        gaming_minutes = EXCLUDED.gaming_minutes,
        total_minutes = EXCLUDED.total_minutes,
        study_percentage = EXCLUDED.study_percentage,
        entertainment_percentage = EXCLUDED.entertainment_percentage,
        others_percentage = EXCLUDED.others_percentage,
        total_activities = EXCLUDED.total_activities,
        most_used_app = EXCLUDED.most_used_app,
        updated_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for daily summary updates
DROP TRIGGER IF EXISTS trigger_update_daily_summary ON activity_logs;
CREATE TRIGGER trigger_update_daily_summary
    AFTER INSERT ON activity_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_daily_summary();

-- Function to update app usage statistics
CREATE OR REPLACE FUNCTION update_app_usage()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO app_usage (
        user_id,
        date,
        app_name,
        category,
        usage_count,
        total_minutes
    )
    VALUES (
        NEW.user_id,
        NEW.date,
        NEW.app_name,
        NEW.category,
        1,
        NEW.duration_seconds / 60.0
    )
    ON CONFLICT (user_id, date, app_name)
    DO UPDATE SET
        usage_count = app_usage.usage_count + 1,
        total_minutes = app_usage.total_minutes + (NEW.duration_seconds / 60.0),
        updated_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for app usage updates
DROP TRIGGER IF EXISTS trigger_update_app_usage ON activity_logs;
CREATE TRIGGER trigger_update_app_usage
    AFTER INSERT ON activity_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_app_usage();

-- Function to calculate weekly summary
CREATE OR REPLACE FUNCTION calculate_weekly_summary(target_user_id UUID, target_date DATE DEFAULT CURRENT_DATE)
RETURNS void AS $$
DECLARE
    week_start DATE;
    week_end DATE;
    target_year INTEGER;
    target_week INTEGER;
BEGIN
    -- Calculate week boundaries (Monday to Sunday)
    week_start := target_date - INTERVAL '1 day' * EXTRACT(DOW FROM target_date)::INTEGER + INTERVAL '1 day';
    week_end := week_start + INTERVAL '6 days';
    target_year := EXTRACT(YEAR FROM target_date);
    target_week := EXTRACT(WEEK FROM target_date);

    -- Insert or update weekly summary
    INSERT INTO weekly_summary (
        user_id,
        week_start_date,
        week_end_date,
        year,
        week_number,
        study_minutes,
        entertainment_minutes,
        others_minutes,
        work_minutes,
        social_minutes,
        productivity_minutes,
        gaming_minutes,
        total_minutes,
        study_percentage,
        entertainment_percentage,
        others_percentage,
        avg_daily_minutes,
        most_productive_day
    )
    SELECT 
        target_user_id,
        week_start,
        week_end,
        target_year,
        target_week,
        COALESCE(SUM(study_minutes), 0),
        COALESCE(SUM(entertainment_minutes), 0),
        COALESCE(SUM(others_minutes), 0),
        COALESCE(SUM(work_minutes), 0),
        COALESCE(SUM(social_minutes), 0),
        COALESCE(SUM(productivity_minutes), 0),
        COALESCE(SUM(gaming_minutes), 0),
        COALESCE(SUM(total_minutes), 0),
        CASE 
            WHEN SUM(total_minutes) > 0 THEN 
                ROUND((SUM(study_minutes) * 100.0 / SUM(total_minutes))::numeric, 2)
            ELSE 0 
        END,
        CASE 
            WHEN SUM(total_minutes) > 0 THEN 
                ROUND((SUM(entertainment_minutes) * 100.0 / SUM(total_minutes))::numeric, 2)
            ELSE 0 
        END,
        CASE 
            WHEN SUM(total_minutes) > 0 THEN 
                ROUND((SUM(others_minutes) * 100.0 / SUM(total_minutes))::numeric, 2)
            ELSE 0 
        END,
        CASE 
            WHEN COUNT(*) > 0 THEN 
                ROUND((SUM(total_minutes) / COUNT(*))::numeric, 2)
            ELSE 0 
        END,
        (
            SELECT date 
            FROM daily_summary 
            WHERE user_id = target_user_id 
                AND date BETWEEN week_start AND week_end 
            ORDER BY study_minutes DESC 
            LIMIT 1
        )
    FROM daily_summary 
    WHERE user_id = target_user_id 
        AND date BETWEEN week_start AND week_end
    ON CONFLICT (user_id, year, week_number)
    DO UPDATE SET
        study_minutes = EXCLUDED.study_minutes,
        entertainment_minutes = EXCLUDED.entertainment_minutes,
        others_minutes = EXCLUDED.others_minutes,
        work_minutes = EXCLUDED.work_minutes,
        social_minutes = EXCLUDED.social_minutes,
        productivity_minutes = EXCLUDED.productivity_minutes,
        gaming_minutes = EXCLUDED.gaming_minutes,
        total_minutes = EXCLUDED.total_minutes,
        study_percentage = EXCLUDED.study_percentage,
        entertainment_percentage = EXCLUDED.entertainment_percentage,
        others_percentage = EXCLUDED.others_percentage,
        avg_daily_minutes = EXCLUDED.avg_daily_minutes,
        most_productive_day = EXCLUDED.most_productive_day,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create updated_at triggers for all tables
CREATE TRIGGER update_activity_logs_updated_at BEFORE UPDATE ON activity_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_daily_summary_updated_at BEFORE UPDATE ON daily_summary
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_weekly_summary_updated_at BEFORE UPDATE ON weekly_summary
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_app_usage_updated_at BEFORE UPDATE ON app_usage
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
