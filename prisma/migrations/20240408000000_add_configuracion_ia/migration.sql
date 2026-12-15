-- CreateEnum
CREATE TYPE "ProveedorIA" AS ENUM ('OPENAI', 'CLAUDE', 'OLLAMA');

-- CreateTable
CREATE TABLE "ConfiguracionIA" (
    "id" TEXT NOT NULL,
    "proveedor" "ProveedorIA" NOT NULL,
    "habilitado" BOOLEAN NOT NULL DEFAULT false,
    "prioridad" INTEGER NOT NULL DEFAULT 0,
    "modelo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracionIA_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfiguracionGeneral" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracionGeneral_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConfiguracionIA_proveedor_key" ON "ConfiguracionIA"("proveedor");

-- CreateIndex
CREATE UNIQUE INDEX "ConfiguracionGeneral_clave_key" ON "ConfiguracionGeneral"("clave");

-- Insert default configuration
INSERT INTO "ConfiguracionIA" ("id", "proveedor", "habilitado", "prioridad", "modelo", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'OPENAI', false, 1, 'gpt-4o-mini', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'CLAUDE', false, 2, 'claude-3-haiku-20240307', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'OLLAMA', false, 3, 'llama3', CURRENT_TIMESTAMP);

-- Insert default general config
INSERT INTO "ConfiguracionGeneral" ("id", "clave", "valor", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'ia_solo_principal', 'false', CURRENT_TIMESTAMP);
