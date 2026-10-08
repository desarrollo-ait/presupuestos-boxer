-- Permite configurar qué módulos arrancan tildados en un presupuesto nuevo
ALTER TABLE plan_modulos ADD COLUMN IF NOT EXISTS tildado_inicial BOOLEAN DEFAULT true;
