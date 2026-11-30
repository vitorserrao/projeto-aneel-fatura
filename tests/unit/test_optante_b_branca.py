"""Testes da Tarifa Branca para o Optante B (REN 1.000/2021, art. 292).

A unidade do Grupo A enquadrada no art. 292 pode ser faturada pela Tarifa
Convencional ("Optante B") ou pela Branca ("Optante B Branca"). Cobrem:

- elegibilidade: a Branca exige o consumo intermediário informado (dado
  ausente não vira zero — premissa D8) e é vedada a pré-pagamento;
- serviço: tarifa Branca do subgrupo B da atividade e conversão do consumo
  (fora ponta da fatura do Grupo A inclui o intermediário -> postos
  exclusivos);
- a Branca fatura os três postos, sem demanda nem ultrapassagem.
"""

from __future__ import annotations

from datetime import date

import pytest

from core.motor_calculo import (
    modalidades_elegiveis,
    motivo_indisponibilidade,
)
from services.calculo_service import CalculoService
from tests.unit.test_optante_b import _RepoFake, _consumidor, _t


def _tarifas_branca():
    # B3 Branca: TUSD e TE por posto (R$/MWh).
    return [
        _t("TUSD", 600.0, "MWh", "B3", "Branca", "Ponta"),
        _t("TUSD", 400.0, "MWh", "B3", "Branca", "Intermediário"),
        _t("TUSD", 200.0, "MWh", "B3", "Branca", "Fora ponta"),
        _t("TE", 300.0, "MWh", "B3", "Branca", "Ponta"),
        _t("TE", 200.0, "MWh", "B3", "Branca", "Intermediário"),
        _t("TE", 100.0, "MWh", "B3", "Branca", "Fora ponta"),
    ]


# ---------------------------------------------------------------------------
# Elegibilidade
# ---------------------------------------------------------------------------


def test_branca_so_entra_com_intermediario_informado():
    sem = _consumidor()  # intermediário 0 = não informado
    assert "OPTANTE B" in modalidades_elegiveis(sem)
    assert "OPTANTE B BRANCA" not in modalidades_elegiveis(sem)
    com = _consumidor(consumo_intermediario_kwh=100.0)
    assert "OPTANTE B BRANCA" in modalidades_elegiveis(com)


def test_branca_nao_entra_se_unidade_nao_e_optante():
    c = _consumidor(consumo_intermediario_kwh=100.0, potencia_transformadores_kva=300.0)
    assert "OPTANTE B" not in modalidades_elegiveis(c)
    assert "OPTANTE B BRANCA" not in modalidades_elegiveis(c)
    # O motivo é o do art. 292, o mesmo do Optante B.
    assert "art. 292" in motivo_indisponibilidade("OPTANTE B BRANCA", c)


def test_branca_vedada_a_pre_pagamento():
    c = _consumidor(consumo_intermediario_kwh=100.0, pre_pagamento=True)
    assert "OPTANTE B BRANCA" not in modalidades_elegiveis(c)
    assert "pré-pagamento" in motivo_indisponibilidade("OPTANTE B BRANCA", c)


def test_motivo_pede_o_intermediario_quando_ausente():
    assert "intermediário" in motivo_indisponibilidade("OPTANTE B BRANCA", _consumidor())


def test_intermediario_maior_que_fora_ponta_e_recusado():
    c = _consumidor(consumo_intermediario_kwh=950.0)  # fora ponta = 900
    assert "OPTANTE B BRANCA" not in modalidades_elegiveis(c)


# ---------------------------------------------------------------------------
# Serviço
# ---------------------------------------------------------------------------


def test_servico_branca_usa_subgrupo_b_e_separa_os_tres_postos():
    repo = _RepoFake(_tarifas_branca())
    c = _consumidor(consumo_intermediario_kwh=100.0)  # ponta 100, FP 900 (inclui 100)
    fatura, _, _ = CalculoService(repo).calcular_detalhado(
        c, "Optante B Branca", "Tarifa de Aplicação"
    )
    # Busca no subgrupo B3 da atividade, modalidade Branca.
    assert repo.ultimos_filtros[0]["subgrupo"] == "B3"
    assert repo.ultimos_filtros[0]["modalidade"] == "Branca"
    # Postos exclusivos: ponta 100, intermediário 100, fora ponta 800 kWh.
    # Ponta  = 100 kWh × (600+300)/1000 = 90
    # Interm = 100 kWh × (400+200)/1000 = 60
    # F.ponta= 800 kWh × (200+100)/1000 = 240
    assert fatura.custo_total == pytest.approx(390.0)
    assert fatura.modalidade == "Optante B Branca"
    descricoes = [l.descricao for l in fatura.linhas]
    assert not any("DEMANDA" in d for d in descricoes)
    assert not any(l.categoria == "ULTRAPASSAGEM" for l in fatura.linhas)


def test_servico_branca_sem_intermediario_nao_calcula():
    repo = _RepoFake(_tarifas_branca())
    with pytest.raises(ValueError, match="intermediário"):
        CalculoService(repo).calcular_detalhado(
            _consumidor(), "Optante B Branca", "Tarifa de Aplicação"
        )


def test_comparacao_inclui_branca_quando_aplicavel():
    repo = _RepoFake(_tarifas_branca())
    c = _consumidor(consumo_intermediario_kwh=100.0)
    r = CalculoService(repo).comparar_modalidades(
        c, "Tarifa de Aplicação", modalidades=["OPTANTE B BRANCA"]
    )
    assert [f.modalidade for f in r.disponiveis] == ["Optante B Branca"]
    nomes = {i.modalidade for i in r.indisponiveis}
    assert {"Azul", "Verde", "Optante B"} <= nomes
