-- A numeração AUT-<ano>-<seq> é sequencial por marca, então o número só
-- precisa ser único dentro da marca (antes era único no banco inteiro, o que
-- fazia a primeira aprovação de uma segunda marca colidir com AUT-<ano>-0001).

-- DropIndex
DROP INDEX "autorizacoes_adesao_numero_key";

-- CreateIndex
CREATE UNIQUE INDEX "autorizacoes_adesao_marcaId_numero_key" ON "autorizacoes_adesao"("marcaId", "numero");
