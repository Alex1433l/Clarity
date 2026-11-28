/*
# Remove shared access from learning documents

1. Modified Tables
- `learning_documents`
  - No columns are changed.
  - Existing rows are preserved.

2. Security Changes
- Remove the previous anonymous shared CRUD policies.
- Keep only the authenticated owner-scoped policies created for each CRUD operation.

3. Important Notes
- This closes the legacy public access path without deleting any notes.
- New and imported notes remain owned by the signed-in account through the database default.
*/

DROP POLICY IF EXISTS "anon_select_learning_documents" ON public.learning_documents;
DROP POLICY IF EXISTS "anon_insert_learning_documents" ON public.learning_documents;
DROP POLICY IF EXISTS "anon_update_learning_documents" ON public.learning_documents;
DROP POLICY IF EXISTS "anon_delete_learning_documents" ON public.learning_documents;
