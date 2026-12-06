"""Cache de consultas de tarifa para UMA requisição em lote.

Num lote de faturas (séries mensais, curva de DC) quase todos os itens pedem
as mesmas tarifas: muda a demanda contratada, não a distribuidora, o subgrupo
ou o mês. Este invólucro memoriza as consultas do ``TarifaRepository`` pelos
argumentos exatos, então cada combinação vai ao banco uma vez só.

Vida curta de propósito: é criado por requisição e descartado no fim, assim
nunca serve tarifa desatualizada depois de uma recarga do banco. O resultado
é o mesmo das consultas diretas (determinismo); listas são devolvidas como
cópia para ninguém alterar o que está guardado.
"""

from __future__ import annotations

import threading
from typing import Any


class TarifaRepositoryCache:
    """Mesma interface do ``TarifaRepository``, com memória por argumentos."""

    _MEMORIZADOS = ("buscar_tarifas", "buscar_componentes", "buscar_bandeira", "buscar_bandeiras")

    def __init__(self, repo) -> None:
        self._repo = repo
        self._cache: dict[tuple, Any] = {}
        self._lock = threading.Lock()
        self.consultas_banco = 0  # para testes/diagnóstico

    def _memorizar(self, nome: str, args: tuple, kwargs: dict) -> Any:
        chave = (nome, args, tuple(sorted(kwargs.items())))
        with self._lock:
            if chave in self._cache:
                return self._copia(self._cache[chave])
        valor = getattr(self._repo, nome)(*args, **kwargs)
        with self._lock:
            self._cache.setdefault(chave, valor)
            self.consultas_banco += 1
        return self._copia(valor)

    @staticmethod
    def _copia(valor: Any) -> Any:
        if isinstance(valor, list):
            return list(valor)
        if isinstance(valor, dict):
            return {k: list(v) if isinstance(v, list) else v for k, v in valor.items()}
        return valor

    def __getattr__(self, nome: str) -> Any:
        if nome in self._MEMORIZADOS:
            return lambda *a, **kw: self._memorizar(nome, a, kw)
        return getattr(self._repo, nome)
