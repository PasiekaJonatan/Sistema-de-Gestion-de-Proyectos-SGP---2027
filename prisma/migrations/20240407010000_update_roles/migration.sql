-- Update RolProyecto enum: add new values and migrate data

-- Add new enum values first (IF NOT EXISTS requires PostgreSQL 9.3+)
DO $$ BEGIN
  ALTER TYPE "RolProyecto" ADD VALUE 'TEAM_LEADER';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TYPE "RolProyecto" ADD VALUE 'STAKEHOLDER';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TYPE "RolProyecto" ADD VALUE 'INTEGRANTE';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TYPE "RolProyecto" ADD VALUE 'SPONSOR';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
