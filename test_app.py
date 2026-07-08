"""Smoke test: python test_app.py"""
import os

os.environ.pop("GROQ_API_KEY", None)  # força fallback (sem rede)

from backend.app import app


def test():
    c = app.test_client()

    assert c.get("/api/status").get_json() == {"env_key": False}

    b = c.post("/api/humor", json={"cidade": "Pelotas", "uf": "RS", "cat": "rain"}).get_json()
    assert b["fonte"] == "fallback"
    assert len(b["noticias"]) == 4
    assert "aviso" in b
    assert b["manchete"] and b["previsao"] and b["dica"]

    r = c.get("/")
    assert r.status_code == 200 and b"HumorTempo" in r.data


if __name__ == "__main__":
    test()
    print("ok")
