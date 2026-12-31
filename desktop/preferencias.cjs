"use strict";

// Preferencias de la persona que valen para toda la app de escritorio, en
// userData/preferencias.json.
//
// Existen porque cada proyecto abierto corre en su propio puerto (ADR 0154) y
// el localStorage del navegador es por puerto: una preferencia guardada ahí se
// perdía al pasar del lobby a un proyecto o de un proyecto a otro. Lo que la
// persona elige en Ajustes, Pantalla, vive aquí y el proceso principal lo
// aplica a cada página que carga la ventana.

const fs = require("node:fs");
const path = require("node:path");

/** Tamaños de la interfaz que ofrece Ajustes, Pantalla (factor de zoom de la ventana). */
const TAMANOS_DE_INTERFAZ = Object.freeze([0.9, 1, 1.1, 1.25]);

/** Lleva cualquier valor al tamaño ofrecido más cercano; lo ilegible vuelve a 100 %. */
function normalizarTamano(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) return 1;
  return TAMANOS_DE_INTERFAZ.reduce(
    (mejor, candidato) => (Math.abs(candidato - numero) < Math.abs(mejor - numero) ? candidato : mejor),
    1,
  );
}

const PREDETERMINADAS = Object.freeze({ tamanoInterfaz: 1, avisosDelSistema: true });

function crearPreferencias(directorio) {
  const archivo = path.join(directorio, "preferencias.json");

  function leer() {
    try {
      const crudo = JSON.parse(fs.readFileSync(archivo, "utf8"));
      return {
        tamanoInterfaz: normalizarTamano(crudo && crudo.tamanoInterfaz),
        avisosDelSistema: !crudo || crudo.avisosDelSistema !== false,
      };
    } catch (_) {
      return { ...PREDETERMINADAS };
    }
  }

  function guardar(cambios = {}) {
    const siguiente = { ...leer() };
    if (Object.prototype.hasOwnProperty.call(cambios, "tamanoInterfaz")) {
      siguiente.tamanoInterfaz = normalizarTamano(cambios.tamanoInterfaz);
    }
    if (typeof cambios.avisosDelSistema === "boolean") siguiente.avisosDelSistema = cambios.avisosDelSistema;
    fs.mkdirSync(directorio, { recursive: true });
    fs.writeFileSync(archivo, JSON.stringify(siguiente, null, 2));
    return siguiente;
  }

  return { archivo, leer, guardar };
}

module.exports = { TAMANOS_DE_INTERFAZ, normalizarTamano, crearPreferencias };
