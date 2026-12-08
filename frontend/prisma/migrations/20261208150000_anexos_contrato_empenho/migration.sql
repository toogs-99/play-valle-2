-- PDFs anexados ao contrato e ao empenho.
ALTER TABLE "contratos" ADD COLUMN "arquivoNome" TEXT, ADD COLUMN "arquivoBase64" TEXT;
ALTER TABLE "empenhos" ADD COLUMN "arquivoNome" TEXT, ADD COLUMN "arquivoBase64" TEXT;
