alter table public.chat_messages
  add column if not exists deleted_by uuid references auth.users(id) on delete set null;