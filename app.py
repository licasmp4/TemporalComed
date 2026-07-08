"""HumorTempo — ponto de entrada.

Dev:    python app.py   (abre o navegador sozinho)
Prod:   gunicorn app:app
"""
import os
import threading
import webbrowser

from backend.app import app

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    threading.Timer(1.0, lambda: webbrowser.open(f"http://localhost:{port}")).start()
    app.run(host="0.0.0.0", port=port)
