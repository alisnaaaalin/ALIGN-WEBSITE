-- ALIGN v3: tambahan minimum untuk percakapan baru dan refleksi siswa.
-- Jalankan satu kali di Supabase SQL Editor setelah meninjau skema yang sudah ada.
-- Tidak menghapus atau mengganti tabel/policy yang sudah ada.

-- 1) Izinkan siswa membuat percakapan hanya untuk dirinya dan guru BK yang ditautkan di profil.
DROP POLICY IF EXISTS "Siswa membuat percakapan dengan guru BK penugasannya" ON public.conversations;
CREATE POLICY "Siswa membuat percakapan dengan guru BK penugasannya"
ON public.conversations
FOR INSERT
TO authenticated
WITH CHECK (
  student_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.student_profiles sp
    WHERE sp.user_id = (SELECT auth.uid())
      AND sp.teacher_id = conversations.teacher_id
  )
);

-- 2) Simpan refleksi per siswa. Guru BK yang ditugaskan dapat membaca, siswa dapat membaca/mengubah miliknya.
CREATE TABLE IF NOT EXISTS public.student_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  responses jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.student_reflections ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.student_reflections TO authenticated;

DROP POLICY IF EXISTS "Siswa membaca refleksi sendiri" ON public.student_reflections;
CREATE POLICY "Siswa membaca refleksi sendiri"
ON public.student_reflections FOR SELECT TO authenticated
USING (student_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Guru BK membaca refleksi siswa bimbingannya" ON public.student_reflections;
CREATE POLICY "Guru BK membaca refleksi siswa bimbingannya"
ON public.student_reflections FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.student_profiles sp
    WHERE sp.user_id = student_reflections.student_id
      AND sp.teacher_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS "Siswa menyimpan refleksi sendiri" ON public.student_reflections;
CREATE POLICY "Siswa menyimpan refleksi sendiri"
ON public.student_reflections FOR INSERT TO authenticated
WITH CHECK (student_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Siswa memperbarui refleksi sendiri" ON public.student_reflections;
CREATE POLICY "Siswa memperbarui refleksi sendiri"
ON public.student_reflections FOR UPDATE TO authenticated
USING (student_id = (SELECT auth.uid()))
WITH CHECK (student_id = (SELECT auth.uid()));

-- 3) Izinkan realtime untuk pesan dan refleksi jika belum terdaftar.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'student_reflections'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.student_reflections;
  END IF;
END $$;
