/**
 * Entrada del visor publicado (ADR 0151 §11). Carga solo los tokens que la
 * superficie usa (unos 47 kB sin comprimir); no carga `theme.css`.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../app/tokens.css";
import "../app/tokens-datos.css";
import "../app/tokens-tablero-formatos.css";
import "../app/movimiento.css";
import "../app/tipografia.css";
import "../features/dashboard/tablero/bloques/bloques.css";
import "../features/dashboard/tablero/bloques/estilos.css";
import "../features/dashboard/tablero/bloques/manual.css";
import "../features/dashboard/tablero/lector/publicado/lector.css";
import "../features/dashboard/tablero/lector/publicado/tema.css";
import "../features/dashboard/tablero/lector/publicado/formatos.css";
import "./visor.css";
import { VisorApp } from "./VisorApp";

const raiz = document.getElementById("visor");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <VisorApp />
    </StrictMode>,
  );
}
