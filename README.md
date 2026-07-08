<div align="center">

# 🌦️ HumorTempo

### *A previsão do tempo que ri da sua cara.*

**Dados 100% reais. Interpretação 0% confiável.**

![Python](https://img.shields.io/badge/Python-3.10+-FFD93D?style=for-the-badge&logo=python&logoColor=1a1a1a)
![Flask](https://img.shields.io/badge/Flask-3.x-FF90B3?style=for-the-badge&logo=flask&logoColor=1a1a1a)
![Groq](https://img.shields.io/badge/Groq-IA%20Comediante-C9B6F8?style=for-the-badge&logo=openai&logoColor=1a1a1a)
![Open-Meteo](https://img.shields.io/badge/Open--Meteo-Satélite%20Fofoqueiro-7EC8E3?style=for-the-badge)
![IBGE](https://img.shields.io/badge/IBGE-Cidades%20Oficiais-A8E6CF?style=for-the-badge)
![License](https://img.shields.io/badge/Selo-Qualidade%20Duvidosa-FF6B6B?style=for-the-badge)

*Escolha sua cidade → receba a previsão real → receba também um boletim cômico,*
*notícias falsas urgentes e uma dica inútil do dia. De nada.* 🎤

</div>

---

## 🎭 O que é isso?

O **HumorTempo** é um site de previsão do tempo com alma de stand-up:

| 🧩 | O quê | Quem faz |
|----|-------|----------|
| 📍 | Lista de estados e cidades do Brasil | **API do IBGE** |
| 🛰️ | Latitude/longitude + previsão de 7 dias | **Open-Meteo** (geocoding + forecast) |
| 🎤 | Boletim cômico, manchetes falsas e dica inútil | **Groq** (LLM llama-3.3-70b) |
| 🐍 | Servir tudo isso com preguiça e elegância | **Flask + Gunicorn** |

E ainda vem com:

- 🎨 **Design soft brutalism** — bordas grossas, sombras duras, cores pastel e zero vergonha
- 🕺 **Mascote animado** que muda de humor com o clima (óculos no sol, guarda-chuva na chuva, touca no frio, suando no calor…)
- 🌧️ **Efeitos climáticos na tela**: chuva, neve, raios, sol girando, névoa e fogo subindo no calorão
- 📜 **Animações de scroll** e parallax no hero
- 🚨 **Ticker de notícias urgentes** de credibilidade zero
- 🏅 **Selo giratório de Qualidade Duvidosa** no rodapé
- 📱 Layout **desktop e mobile**

---

## 🚀 Rodando em 30 segundos

```bash
# 1. clone
git clone https://github.com/licasmp4/TemporalComed.git
cd TemporalComed

# 2. instale
pip install -r requirements.txt

# 3. rode — o navegador abre sozinho ✨
python app.py
```

> 🔑 **Chave da Groq (opcional):** pegue grátis em [console.groq.com/keys](https://console.groq.com/keys)
> e cole **direto no site** (botão *API Key* no topo) **ou** num arquivo `.env`:
>
> ```env
> GROQ_API_KEY=gsk_sua_chave_aqui
> ```
>
> Sem chave? O site funciona igual — com piadas de estoque. Menos frescas, tipo pão de ontem. 🥖

---

## ☁️ Deploy no Render.com

| Campo | Valor |
|-------|-------|
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `gunicorn app:app` |
| **Environment** | `GROQ_API_KEY` = sua chave (opcional) |

Pronto. O Render detecta a porta sozinho via `$PORT`. ☕

---

## 📁 Estrutura

```
TemporalComed/
├── app.py              # ponto de entrada (dev + gunicorn)
├── requirements.txt
├── backend/
│   └── app.py          # Flask: serve o front + proxy do humor (Groq)
└── frontend/
    ├── index.html      # HTML puro
    ├── css/style.css   # soft brutalism + animações
    └── js/app.js       # IBGE + Open-Meteo + render
```

*A chave da Groq nunca vai pro navegador de terceiros — o backend faz o proxy.* 🔒

---

## 🧪 Teste

```bash
python test_app.py   # deve imprimir "ok"
```

---

<div align="center">

## 🏅 Créditos

📍 [IBGE](https://servicodados.ibge.gov.br/api/docs/localidades) · 🛰️ [Open-Meteo](https://open-meteo.com/) · 🎤 [Groq](https://groq.com/)

Feito com ☕ café, 😏 sarcasmo e APIs alheias por **[licasmp4](https://github.com/licasmp4)** + Claude

*⚠️ Se a previsão errar, a culpa é da atmosfera. Processos, favor encaminhar às nuvens.*

**★ SELO DE QUALIDADE DUVIDOSA — 100% CHUTE CERTIFICADO ★**

</div>
