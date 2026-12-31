"use strict";

// En Windows, R deduce su carpeta personal ("~") con una función que responde
// en la codificación antigua del sistema, mientras el motor trabaja en UTF-8.
// Con una tilde o una ñ en el nombre de la cuenta (C:\Users\María) esa ruta
// queda ilegible: el proyecto se abría, pero cada proceso en segundo plano
// terminaba con "file name conversion problem". R usa `R_USER` antes de
// deducirla, y una variable de entorno sí le llega en UTF-8.

/**
 * Variables que el proceso de R necesita para ubicar la carpeta personal.
 * `documentos` devuelve la carpeta Documentos, la misma que R elige por su cuenta.
 */
function entornoCarpetaPersonal({ platform = process.platform, env = process.env, documentos }) {
  if (platform !== "win32" || env.R_USER || env.HOME) return {};
  try {
    const carpeta = documentos();
    return carpeta ? { R_USER: carpeta } : {};
  } catch (_error) {
    // Sin carpeta Documentos, R la busca como siempre.
    return {};
  }
}

module.exports = { entornoCarpetaPersonal };
