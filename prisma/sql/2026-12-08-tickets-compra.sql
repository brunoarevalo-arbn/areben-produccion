-- Tickets de compra subidos en foto (8-dic-2026, Bruno: «que suba foto del ticket»).
-- Sólo crea una tabla nueva. Idempotente.
CREATE TABLE IF NOT EXISTS "tickets_compra" (
  "id" TEXT NOT NULL,
  "fotos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "estadoPago" "EstadoPago" NOT NULL,
  "formaPago" TEXT,
  "paraQue" TEXT NOT NULL,
  "proveedorNombre" TEXT,
  "total" DECIMAL(65,30),
  "revisado" BOOLEAN NOT NULL DEFAULT false,
  "revisadoAt" TIMESTAMP(3),
  "revisadoPor" TEXT,
  "destino" TEXT,
  "compraId" TEXT,
  "gastoId" TEXT,
  "creadoPor" TEXT NOT NULL,
  "creadoPorNombre" TEXT NOT NULL,
  "creadoAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tickets_compra_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "tickets_compra_revisado_idx" ON "tickets_compra"("revisado");
CREATE INDEX IF NOT EXISTS "tickets_compra_creadoPor_idx" ON "tickets_compra"("creadoPor");
