-- Migration: Add User Sessions Table for Multi-Device Login Detection
-- Run this in Supabase SQL Editor if you already have the database set up

-- Create user_sessions table
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_token TEXT NOT NULL UNIQUE,
  device_info TEXT,
  ip_address TEXT,
  user_agent TEXT,
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days')
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);

-- Enable RLS
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- Create RLS policy
CREATE POLICY "Allow all for authenticated users" ON user_sessions FOR ALL USING (auth.role() = 'authenticated');

-- Function to clean up expired sessions (optional, can be run periodically)
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS void AS $$
BEGIN
  DELETE FROM user_sessions WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Comments
COMMENT ON TABLE user_sessions IS 'Tracks active user sessions to prevent concurrent logins from multiple devices';
COMMENT ON COLUMN user_sessions.session_token IS 'Unique token identifying this session (JWT access token)';
COMMENT ON COLUMN user_sessions.device_info IS 'Device type (e.g., iPhone, Windows PC, Android)';
COMMENT ON COLUMN user_sessions.last_activity IS 'Last time this session was active';
COMMENT ON COLUMN user_sessions.expires_at IS 'When this session expires (default 7 days)';
