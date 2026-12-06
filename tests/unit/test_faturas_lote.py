"""Testes do lote de faturas (POST /api/calculo/faturas/lote) e do cache.

O lote é só desempenho: cada item tem que dar exatamente a mesma resposta da
chamada avulsa (POST /api/calculo/fatura) com o mesmo corpo e parâmetros.
Sem banco: o serviço é substituído por um falso que usa o motor do core com
tarifas fictícias.
"""

from __future__ import annotations

from datetime import date

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.routers import calculo as rotas
from core.models import Consumidor as CoreConsumidor
from core.motor_calculo import calcular_fatura
from core.tarifas import ParcelaTarifaria
from infra.repositories.cache_repository import TarifaRepositoryCache

PARCELAS = {
    "Azul": [
        ParcelaTarifaria("TUSD", "DEMANDA", "PONTA", "R$/kW", 20.0),
        ParcelaTarifaria("TUSD", "DEMANDA", "FORA PONTA", "R$/kW", 10.0),
        ParcelaTarifaria("TUSD", "ENERGIA", "PONTA", "R$/MWh", 300.0),
        ParcelaTarifaria("TUSD", "ENERGIA", "FORA PONTA", "R$/MWh", 200.0),
        ParcelaTarifaria("TE", "ENERGIA", "PONTA", "R$/MWh", 400.0),
        ParcelaTarifaria("TE", "ENERGIA", "FORA PONTA", "R$/MWh", 350.0),
    ],
    "Verde": [
        ParcelaTarifaria("TUSD", "DEMANDA", "PONTA", "R$/kW", 12.0),
        ParcelaTarifaria("TUSD", "ENERGIA", "PONTA", "R$/MWh", 300.0),
        ParcelaTarifaria("TUSD", "ENERGIA", "FORA PONTA", "R$/MWh", 200.0),
        ParcelaTarifaria("TE", "ENERGIA", "PONTA", "R$/MWh", 400.0),
        ParcelaTarifaria("TE", "ENERGIA", "FORA PONTA", "R$/MWh", 350.0),
    ],
}


class _ServicoFalso:
    """Só o que o router usa: ``calcular_detalhado``."""

    def calcular_detalhado(self, consumidor: CoreConsumidor, modalidade, base, **kw):
        if consumidor.distribuidora == "ERRO":
            raise ValueError("distribuidora sem tarifa vigente")
        if modalidade not in PARCELAS:
            raise ValueError(f"modalidade {modalidade} indisponível")
        r = calcular_fatura(
            consumidor, modalidade, PARCELAS[modalidade],
            aplicar_tributos=kw.get("aplicar_tributos", False),
            pis=kw.get("pis", 0.0), cofins=kw.get("cofins", 0.0), icms=kw.get("icms", 0.0),
        )
        return r, [], [("info", f"tipo_icms={kw.get('tipo_icms')}")]


@pytest.fixture
def client():
    app.dependency_overrides[rotas._calculo_service] = _ServicoFalso
    app.dependency_overrides[rotas._calculo_service_lote] = _ServicoFalso
    yield TestClient(app)
    app.dependency_overrides.clear()


def _perfil(dc=1_200.0, distribuidora="DIST", data="2024-01-01"):
    return {
        "distribuidora": distribuidora,
        "subgrupo": "A4",
        "classe": "Não se aplica",
        "subclasse": "Não se aplica",
        "detalhe": "Não se aplica",
        "data_referencia": data,
        "consumo_ponta_kwh": 100_000.0,
        "consumo_fora_ponta_kwh": 900_000.0,
        "demanda_ponta_kw": 1_000.0,
        "demanda_fora_ponta_kw": 2_000.0,
        "demanda_contratada_ponta_kw": dc,
        "demanda_contratada_fora_ponta_kw": 1_500.0,
    }


def test_lote_igual_as_chamadas_avulsas_e_na_mesma_ordem(client):
    # Parâmetros como o frontend manda: strings da query string.
    pedidos = [
        (_perfil(dc), {"modalidade": mod, "aplicar_tributos": trib, "pis": "0.0165",
                       "cofins": "0.076", "icms": "0.17"})
        for dc in (900.0, 1_200.0, 1_800.0)
        for mod in ("Azul", "Verde")
        for trib in ("true", "false")
    ]
    r = client.post(
        "/api/calculo/faturas/lote",
        json={"itens": [{"consumidor": c, "params": p} for c, p in pedidos]},
    )
    assert r.status_code == 200, r.text
    resultados = r.json()["resultados"]
    assert len(resultados) == len(pedidos)
    for (corpo, params), item in zip(pedidos, resultados):
        avulso = client.post("/api/calculo/fatura", json=corpo, params=params)
        assert avulso.status_code == 200
        assert item["ok"] is True
        assert item["resultado"] == avulso.json()


def test_item_com_erro_nao_derruba_o_lote(client):
    itens = [
        {"consumidor": _perfil(), "params": {"modalidade": "Azul"}},
        {"consumidor": _perfil(distribuidora="ERRO"), "params": {"modalidade": "Azul"}},
        {"consumidor": _perfil(), "params": {"modalidade": "Verde"}},
    ]
    r = client.post("/api/calculo/faturas/lote", json={"itens": itens})
    assert r.status_code == 200
    a, b, c = r.json()["resultados"]
    assert a["ok"] and c["ok"]
    assert b == {"ok": False, "resultado": None, "status": 422,
                 "detail": "distribuidora sem tarifa vigente"}
    avulso = client.post("/api/calculo/fatura", json=itens[1]["consumidor"],
                         params={"modalidade": "Azul"})
    assert avulso.status_code == b["status"]
    assert avulso.json()["detail"] == b["detail"]


def test_params_omitidos_usam_os_mesmos_defaults_do_avulso(client):
    r = client.post("/api/calculo/faturas/lote", json={"itens": [{"consumidor": _perfil()}]})
    avulso = client.post("/api/calculo/fatura", json=_perfil())
    assert r.json()["resultados"][0]["resultado"] == avulso.json()


def test_lote_vazio_ou_grande_demais_e_recusado(client):
    assert client.post("/api/calculo/faturas/lote", json={"itens": []}).status_code == 422
    muitos = [{"consumidor": _perfil()}] * 301
    assert client.post("/api/calculo/faturas/lote", json={"itens": muitos}).status_code == 422


def test_parametro_fora_do_limite_e_recusado(client):
    r = client.post("/api/calculo/faturas/lote",
                    json={"itens": [{"consumidor": _perfil(), "params": {"icms": 1.5}}]})
    assert r.status_code == 422


# --------------------------------------------------------------------------- #
# Cache de tarifas por requisição
# --------------------------------------------------------------------------- #


class _RepoContador:
    def __init__(self):
        self.chamadas = 0

    def buscar_tarifas(self, **kw):
        self.chamadas += 1
        return [("tarifa", kw.get("data"), kw.get("modalidade"))]

    def buscar_bandeira(self, competencia):
        self.chamadas += 1
        return None

    def listar_subgrupos(self):
        return ["A4"]


def test_cache_consulta_cada_combinacao_uma_vez():
    repo = _RepoContador()
    cache = TarifaRepositoryCache(repo)
    for _ in range(20):
        for mes in (1, 2, 3):
            cache.buscar_tarifas(data=date(2024, mes, 1), modalidade="Azul", posto=None)
        cache.buscar_bandeira(date(2024, 1, 1))
    assert repo.chamadas == 3 + 1
    # Argumentos diferentes não se misturam.
    assert cache.buscar_tarifas(data=date(2024, 1, 1), modalidade="Verde", posto=None) == [
        ("tarifa", date(2024, 1, 1), "Verde")
    ]
    assert repo.chamadas == 5
    # Métodos não memorizados passam direto.
    assert cache.listar_subgrupos() == ["A4"]


def test_cache_devolve_copia_da_lista():
    cache = TarifaRepositoryCache(_RepoContador())
    a = cache.buscar_tarifas(data=date(2024, 1, 1))
    a.clear()
    assert cache.buscar_tarifas(data=date(2024, 1, 1)) != []
