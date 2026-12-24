"use strict";

// Aviso del sistema al terminar una tarea larga y avance en el icono de la app.
//
// La página dice qué tarea terminó y en qué vista está su resultado. Aquí se
// decide si corresponde avisar: solo con la ventana en segundo plano y la
// preferencia encendida. El aviso lleva dos textos, la tarea y el estudio, y
// nada más de lo que mande la página.

const LARGO_MAXIMO = 120;

function texto(valor) {
  return typeof valor === "string" ? valor.replace(/\s+/g, " ").trim().slice(0, LARGO_MAXIMO) : "";
}

/** Solo una dirección interna de la app: la ruta con su consulta, sin protocolo ni servidor. */
function rutaInterna(valor) {
  return typeof valor === "string" && /^\/(?![/\\])/.test(valor) && valor.length < 2000 ? valor : null;
}

function crearAvisos({ Notification, ventana, activos }) {
  // Electron descarta un aviso cuyo objeto recoge el recolector: se conserva hasta que se cierra.
  const vigentes = new Set();

  function avisar({ tarea, estudio, alPulsar }) {
    const titulo = texto(tarea);
    const win = ventana();
    if (!titulo || !win || win.isDestroyed() || win.isFocused() || !activos() || !Notification.isSupported()) return false;
    const aviso = new Notification({ title: titulo, body: texto(estudio) });
    vigentes.add(aviso);
    aviso.on("close", () => vigentes.delete(aviso));
    aviso.on("click", () => {
      vigentes.delete(aviso);
      const actual = ventana();
      if (!actual || actual.isDestroyed()) return;
      if (actual.isMinimized()) actual.restore();
      actual.show();
      actual.focus();
      alPulsar(actual);
    });
    aviso.show();
    return true;
  }

  return {
    tareaTerminada({ tarea, estudio, ruta } = {}) {
      const destino = rutaInterna(ruta);
      return avisar({ tarea, estudio, alPulsar: (win) => { if (destino) win.webContents.send("avisos:abrir", destino); } });
    },
    // Entra la página y no este proceso: antes de salir del proyecto abierto lleva sus cambios al motor.
    proyectoListo({ id, nombre }) {
      return avisar({ tarea: "Proyecto listo", estudio: nombre, alPulsar: (win) => win.webContents.send("avisos:entrar", id) });
    },
    /** `null`: sin tareas. Negativo: en curso sin porcentaje. */
    avance(valor) {
      const win = ventana();
      if (!win || win.isDestroyed()) return;
      const numero = Number(valor);
      if (valor === null || valor === undefined || !Number.isFinite(numero)) win.setProgressBar(-1);
      else win.setProgressBar(numero < 0 ? 2 : Math.min(1, numero));
    },
  };
}

/** Los proyectos que pasaron a "listo" entre dos listas. */
function recienListos(antes, ahora) {
  const previos = new Map((antes || []).map((p) => [p.id, p.estado]));
  return (ahora || []).filter((p) => p.estado === "listo" && previos.has(p.id) && previos.get(p.id) !== "listo");
}

module.exports = { crearAvisos, recienListos, rutaInterna };
