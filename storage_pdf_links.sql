-- =============================================
-- Links de visualización de PDF (Supabase Storage)
-- Ejecutar una sola vez en el SQL Editor de Supabase.
-- =============================================
-- Crea un bucket público donde la app sube el PDF de cada presupuesto.
-- Cada PDF se guarda en una carpeta con un UUID aleatorio, así el link
-- no se puede adivinar a partir del número de presupuesto.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('presupuestos-pdf', 'presupuestos-pdf', true, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- La app se conecta con la anon key (no usa Supabase Auth), así que la
-- subida se permite al rol anon, solo dentro de este bucket y solo PDFs.
-- La lectura es por URL pública del bucket: no hace falta policy de SELECT,
-- y sin ella nadie puede listar el contenido del bucket.
DROP POLICY IF EXISTS "presupuestos_pdf_insert" ON storage.objects;
CREATE POLICY "presupuestos_pdf_insert"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'presupuestos-pdf');
