-- Existing, unbaselined legacy databases only. Never run on fresh databases.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    RAISE EXCEPTION 'Migration history exists. Review it before baselining.';
  END IF;
END $$;
ALTER TABLE public.categories RENAME COLUMN "order" TO sort_order;
COMMIT;
