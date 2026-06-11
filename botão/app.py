from flask import Flask
import requests

app = Flask(__name__)

IP_ESP32 = "192.168.212.34" 

@app.route("/")
def inicio():
    return """
    <h1>Controle de Acesso</h1>

    <button onclick="abrirPorta()">
        Abrir Porta
    </button>

    <p id="resultado"></p>

    <script>
        async function abrirPorta() {

            const resposta = await fetch(
                "/abrir",
                {
                    method: "POST"
                }
            );

            const texto = await resposta.text();

            document.getElementById("resultado").innerText = texto;
        }
    </script>
    """

@app.route("/abrir", methods=["POST"])
def abrir():

    try:
        resposta = requests.post(
            f"http://{IP_ESP32}/abrir"
        )

        return resposta.text

    except Exception:
        return "Erro ao conectar ao ESP32"

app.run(host="0.0.0.0", port=5000)