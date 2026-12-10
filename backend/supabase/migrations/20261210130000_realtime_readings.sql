-- Mo’s Standard F39: neue Messwerte erscheinen in der Web-App von selbst. Die App abonniert INSERTs auf `readings`
-- über Supabase Realtime; RLS gilt auch hier (nur angemeldete Konten, Policy "authenticated full access").
alter publication supabase_realtime add table public.readings;
