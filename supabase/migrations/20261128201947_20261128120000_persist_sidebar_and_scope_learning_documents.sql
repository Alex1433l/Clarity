/*
# Persist sidebar state and protect learning documents

1. Modified Tables
- `profiles`
  - Add `sidebar_collapsed` (boolean): whether the signed-in user's desktop sidebar is hidden.
- `learning_documents`
  - Add `user_id` (uuid): the authenticated owner of each note.

2. Data Safety
- Existing profile rows keep their current values and receive `false` for the new sidebar preference.
- New notes automatically receive the signed-in user's id through the database default.
- Existing learning document rows are preserved. Rows without an owner remain inaccessible to signed-in users until explicitly associated by an administrator; no records are deleted.

3. Security
- Learning documents use authenticated owner-scoped SELECT, INSERT, UPDATE, and DELETE policies.
- The browser does not need to provide `user_id`; PostgreSQL derives it from `auth.uid()`.
- Profile access remains limited to the signed-in owner through the existing profile policies.

4. Important Notes
- The application only reads and writes the new preference and owner field through the authenticated Supabase session.
- The four learning-document policies are kept separate by operation so each access path is explicit.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS sidebar_collapsed boolean NOT NULL DEFAULT false;

ALTER TABLE public.learning_documents
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.learning_documents
  ALTER COLUMN user_id SET DEFAULT auth.uid();

ALTER TABLE public.learning_documents ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_documents TO authenticated;

DROP POLICY IF EXISTS "users_select_own_learning_documents" ON public.learning_documents;
CREATE POLICY "users_select_own_learning_documents" ON public.learning_documents
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_insert_own_learning_documents" ON public.learning_documents;
CREATE POLICY "users_insert_own_learning_documents" ON public.learning_documents
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_update_own_learning_documents" ON public.learning_documents;
CREATE POLICY "users_update_own_learning_documents" ON public.learning_documents
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_delete_own_learning_documents" ON public.learning_documents;
CREATE POLICY "users_delete_own_learning_documents" ON public.learning_documents
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
