function atualizarRelogio() {

    let agora = new Date();

    let dataHora = agora.toLocaleString("pt-BR");

    document.getElementById("relogio").innerHTML = dataHora;
}

setInterval(atualizarRelogio, 1000);

atualizarRelogio();

function iniciar() {

    alert("Indo para a tela de login RFID");

    // futuramente:
    // window.location.href = "/login";
}


function iniciar() {
    window.location.href = "/rfid";
}