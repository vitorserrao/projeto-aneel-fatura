"""Contratos de entrada/saída do cálculo de fatura ACR.

A operação "perfil do consumidor → fatura" devolve as LINHAS da fatura
(estrutura do Simulador de Fatura) + totais + notas. Nenhuma fórmula aqui —
apenas a forma do resultado do core (``ResultadoFatura``/``LinhaFatura``).
"""

from __future__ import annotations

from pydantic import BaseModel, Field

from schemas.consumidor import Consumidor


class LinhaFaturaOut(BaseModel):
    """Uma linha da fatura (tarifária ou adicional)."""

    descricao: str
    categoria: str
    quantidade: float
    tarifa: float
    custo: float


class FaturaOut(BaseModel):
    """Fatura de uma modalidade (linhas + total)."""

    modalidade: str
    base_tarifaria: str
    linhas: list[LinhaFaturaOut] = Field(default_factory=list)
    custo_tarifas: float = 0.0
    custo_total: float = 0.0
    aplicar_tributos: bool = False
    tarifas_nao_mapeadas: int = Field(
        default=0,
        description="Número de tarifas vigentes cujo posto/grandeza não foi "
        "mapeado (regra P5 pendente).",
    )
    pi: float | None = Field(
        default=None,
        description="Preço de Indiferença (R$/MWh) desta modalidade, quando "
        "calculado (docs/epi.md).",
    )


class Nota(BaseModel):
    """Nota de limitação/escopo do resultado (transparência)."""

    tipo: str
    mensagem: str


class FaturaResponse(BaseModel):
    """Resposta única da operação de cálculo de fatura."""

    fatura: FaturaOut
    notas: list[Nota] = Field(default_factory=list)


class ModalidadeIndisponivelOut(BaseModel):
    """Modalidade não disponível para o perfil e o motivo."""

    modalidade: str
    motivo: str


class ComparacaoOut(BaseModel):
    """Comparação Azul × Verde: ranking de disponíveis + indisponíveis."""

    disponiveis: list[FaturaOut] = Field(default_factory=list)
    indisponiveis: list[ModalidadeIndisponivelOut] = Field(default_factory=list)
    melhor: str | None = Field(
        default=None,
        description="Modalidade disponível de menor custo_total.",
    )


class ComparacaoResponse(BaseModel):
    """Resposta da operação de comparação de modalidades."""

    comparacao: ComparacaoOut
    notas: list[Nota] = Field(default_factory=list)


# --------------------------------------------------------------------------- #
# Lote de faturas (POST /api/calculo/faturas/lote)
# --------------------------------------------------------------------------- #
# Mesmo cálculo de POST /api/calculo/fatura, para várias faturas numa única
# requisição. Existe só por desempenho: o frontend montava séries mensais e a
# curva de DC com centenas de chamadas avulsas (cada uma com a latência da
# rede e do servidor). Nenhuma regra muda aqui.

class ParametrosFatura(BaseModel):
    """Os mesmos query params de ``POST /api/calculo/fatura``, como corpo.

    Defaults e limites idênticos aos do endpoint avulso: um item do lote e a
    chamada avulsa com os mesmos valores dão exatamente a mesma fatura.
    """

    modalidade: str = "AZUL"
    base_tarifaria: str = "Tarifa de Aplicação"
    aplicar_tributos: bool = False
    pis: float = Field(default=0.0, ge=0, le=1)
    cofins: float = Field(default=0.0, ge=0, le=1)
    icms: float = Field(default=0.0, ge=0, le=1)
    tipo_icms: str = "fora"
    reativos_direto: bool = False
    tarifa_reativo_energia_r_kvarh: float | None = Field(default=None, ge=0)
    tarifa_reativo_demanda_r_kvar: float | None = Field(default=None, ge=0)
    arredondar_centavos: bool = False
    demanda_isenta_icms: bool = False
    demanda_isenta_icms_kw: float | None = Field(default=None, ge=0)
    tributar_reativos: bool = False


class ItemLoteFatura(BaseModel):
    """Um pedido do lote: perfil (corpo) + parâmetros (antes query string)."""

    consumidor: Consumidor
    params: ParametrosFatura = Field(default_factory=ParametrosFatura)


# Teto por requisição: o frontend divide pedidos maiores em vários lotes.
MAX_ITENS_LOTE = 300


class LoteFaturaRequest(BaseModel):
    itens: list[ItemLoteFatura] = Field(min_length=1, max_length=MAX_ITENS_LOTE)


class ResultadoItemLote(BaseModel):
    """Resultado de um item, na mesma posição do pedido.

    Falha de um item não derruba o lote: vem ``ok=false`` com o ``status`` e o
    ``detail`` que o endpoint avulso teria devolvido.
    """

    ok: bool
    resultado: FaturaResponse | None = None
    status: int | None = None
    detail: str | None = None


class LoteFaturaResponse(BaseModel):
    resultados: list[ResultadoItemLote]
