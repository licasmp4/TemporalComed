"""HumorTempo — backend Flask.

Serve o frontend estático e faz proxy do humor via Groq
(a chave nunca aparece no navegador de terceiros).
"""
import json
import os
import random

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory

load_dotenv()

FRONTEND = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
app = Flask(__name__, static_folder=FRONTEND, static_url_path="")

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

SYSTEM_PROMPT = """Você é o "Garoto do Tempo", apresentador de previsão do tempo brasileiro \
extremamente sarcástico, estilo stand-up comedy. Você recebe dados meteorológicos REAIS e \
transforma tudo em um boletim cômico. Nunca invente os números — só a interpretação é absurda.

Responda SEMPRE e SOMENTE com JSON válido nesta estrutura exata:
{
  "manchete": "manchete curta e engraçada sobre o clima da cidade",
  "previsao": "previsão cômica de 2 a 3 frases, com exageros, comparações absurdas e humor brasileiro",
  "noticias": [
    {"titulo": "título de notícia falsa e absurda relacionada ao clima da cidade", "texto": "1 a 2 frases da notícia"},
    {"titulo": "...", "texto": "..."},
    {"titulo": "...", "texto": "..."},
    {"titulo": "...", "texto": "..."}
  ],
  "dica": "uma dica inútil porém engraçada para o dia"
}
Regras: humor leve, sem ofensas pesadas, sem política. Cite a cidade pelo nome. 4 notícias, sempre."""

FALLBACK = {
    "sun": ("Sol confirma presença e não trouxe protetor pra ninguém",
            "Céu limpo, sol brilhando com a autoestima lá em cima. Ideal pra fingir que vai correr no parque e acabar tomando açaí."),
    "cloud": ("Céu indeciso entra em reunião e não sai conclusão",
              "Nublado daquele jeito: nem sol pra reclamar, nem chuva pra justificar ficar em casa. O clima está no modo 'visto às 14:32'."),
    "rain": ("Água que cai do céu volta a surpreender moradores",
             "Chuva confirmada. O varal já perdeu a esperança e o seu tênis branco também. Leve guarda-chuva ou abrace a vida molhada."),
    "storm": ("Tempestade chega fazendo drama e exige atenção total",
              "Trovão, raio e vento fazendo show sem cobrar ingresso. Dia perfeito pra desligar da tomada tudo que você ama."),
    "snow": ("Neve aparece e brasileiros não sabem o que fazer com isso",
             "Frio de verdade, daquele que transforma qualquer um em burrito de cobertor. Casaco não é opcional, é personalidade."),
    "fog": ("Neblina engole a cidade e ninguém acha nada",
            "Visibilidade de história mal contada. Se dirigir, vá devagar; se andar a pé, torça pra não abraçar um poste por engano."),
}

NOTICIAS_FALLBACK = [
    ("Varal da dona Maria entra em estado de alerta em {cidade}",
     "Roupas estendidas há três dias seguem aguardando definição do tempo. Família já cogita secadora."),
    ("Homem que lavou o carro ontem assume culpa pela mudança do clima",
     "Morador de {cidade} pede desculpas públicas. Vizinhança avalia proibir lavagens aos domingos."),
    ("Meteorologista acerta previsão e vira alvo de investigação",
     "Autoridades de {cidade} desconfiam: 'não é normal'. Ele alega sorte e dor no joelho da avó."),
    ("Pombas da praça central fazem reunião de emergência",
     "Pauta: onde ficar quando o tempo virar. Ata da reunião foi deixada no seu para-brisa."),
]

DICAS = [
    "Beba água. Não, café não conta. Refrigerante muito menos.",
    "Se o tempo virar, vire junto. Flexibilidade é tudo.",
    "Leve casaco E protetor solar. Confiar no clima é coisa de amador.",
    "Hoje é um ótimo dia para adiar aquilo que você já ia adiar mesmo.",
    "Olhe pro céu antes de sair. É de graça e erra menos que app.",
]


def fallback_boletim(cidade, cat, aviso=None):
    manchete, previsao = FALLBACK.get(cat, FALLBACK["cloud"])
    boletim = {
        "manchete": manchete,
        "previsao": previsao.replace("{cidade}", cidade),
        "noticias": [
            {"titulo": t.format(cidade=cidade), "texto": x.format(cidade=cidade)}
            for t, x in NOTICIAS_FALLBACK
        ],
        "dica": random.choice(DICAS),
        "fonte": "fallback",
    }
    if aviso:
        boletim["aviso"] = aviso
    return boletim


def normaliza(boletim, cidade, cat):
    """Garante a estrutura mesmo se a IA viajar no formato."""
    base = fallback_boletim(cidade, cat)
    out = {k: boletim.get(k) or base[k] for k in ("manchete", "previsao", "dica")}
    noticias = boletim.get("noticias")
    if not isinstance(noticias, list) or not noticias:
        noticias = base["noticias"]
    out["noticias"] = [
        {"titulo": str(n.get("titulo", "")), "texto": str(n.get("texto", ""))}
        for n in noticias[:4] if isinstance(n, dict)
    ] or base["noticias"]
    out["fonte"] = "groq"
    return out


@app.get("/")
def index():
    return send_from_directory(FRONTEND, "index.html")


@app.get("/api/status")
def status():
    return jsonify({"env_key": bool(os.environ.get("GROQ_API_KEY"))})


@app.post("/api/humor")
def humor():
    data = request.get_json(silent=True) or {}
    key = (data.get("api_key") or os.environ.get("GROQ_API_KEY") or "").strip()
    cidade = data.get("cidade", "sua cidade")
    uf = data.get("uf", "")
    cat = data.get("cat", "cloud")
    clima = data.get("clima", {})

    if not key:
        return jsonify(fallback_boletim(
            cidade, cat, "Sem chave da Groq — humor de estoque ativado. 🥫"))

    user_msg = (
        f"Cidade: {cidade} - {uf}\n"
        f"Agora: {clima.get('desc', '?')}, {clima.get('temp', '?')}°C "
        f"(sensação {clima.get('sensacao', '?')}°C), umidade {clima.get('umidade', '?')}%, "
        f"vento {clima.get('vento', '?')} km/h.\n"
        f"Hoje: mínima {clima.get('min', '?')}°C / máxima {clima.get('max', '?')}°C, "
        f"chance de chuva {clima.get('chuva', '?')}%.\n"
        f"Gere o JSON do boletim cômico."
    )

    try:
        r = requests.post(
            GROQ_URL,
            headers={"Authorization": f"Bearer {key}"},
            json={
                "model": GROQ_MODEL,
                "temperature": 0.9,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_msg},
                ],
            },
            timeout=30,
        )
        if r.status_code == 401:
            return jsonify(fallback_boletim(
                cidade, cat, "Chave da Groq inválida — confere aí. 🔑"))
        r.raise_for_status()
        content = r.json()["choices"][0]["message"]["content"]
        return jsonify(normaliza(json.loads(content), cidade, cat))
    except Exception:
        return jsonify(fallback_boletim(
            cidade, cat, "A IA tirou folga — humor de estoque no ar. 😴"))
