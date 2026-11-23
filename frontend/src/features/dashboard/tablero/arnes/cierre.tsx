/**
 * Escena del arnés: la lámina de cierre con la ficha técnica, con 6, 10 y 14 filas de datos. Reproduce el marcado
 * de `vista/maquetas/Cierre.tsx` (titular a la izquierda, ficha a la derecha y pie con el número de página) para
 * comprobar que la ficha cabe siempre dentro del área útil (`ajustarFicha`).
 *
 * Dirección: `?tipo=ficha_tecnica&modo=lamina&escena=cierre`.
 */

import type { CSSProperties } from "react";
import { componenteDe } from "../bloques/registro";
import type { FichaDelEstudio, Resultado } from "../modelo/tipos";
import { contextoDelArnes, piezaDelArnes } from "./datosDelArnes";

export const FILAS_DE_CIERRE = [6, 10, 14] as const;
type Filas = (typeof FILAS_DE_CIERRE)[number];

const ANCHO = 960;

/** La ficha sintética con tantas líneas de datos como se pide. */
function fichaDe(partida: FichaDelEstudio, filas: Filas): FichaDelEstudio {
  const seis: FichaDelEstudio = {
    ...partida,
    base: "Encuesta general",
    tipo: "territorial",
    campo: { inicio: "2026-06-13", fin: "2026-07-03" },
    universo: { nivel: "distrito", etiqueta: "Población del marco", poblacion: 9031584 },
    n_programado: null,
    confianza: null,
    margen_diseno: null,
    margen_logrado: null,
    deducidos: [],
  };
  if (filas === 6) return seis;
  const diez: FichaDelEstudio = { ...seis, n_programado: 1200, confianza: 0.95, margen_diseno: [{ componente: null, valor: 0.025 }], margen_logrado: 0.027 };
  if (filas === 10) return diez;
  return {
    ...diez,
    ponderado: true,
    ponderacion: { ...partida.ponderacion, estado: "aplicada", deff: 1.42, n_efectivo: 903.5 },
    margen_diseno: [
      { componente: "Muestra con representatividad a nivel universidad", valor: 0.025 },
      { componente: "Muestra con representatividad a nivel facultad", valor: 0.05 },
      { componente: "Muestra con representatividad a nivel escuela profesional", valor: 0.08 },
    ],
  };
}

export function EscenaDeCierre({ filas, clave, estilo }: { filas: Filas; clave: string; estilo: "editorial" | "sala" }) {
  const pieza = piezaDelArnes({ tipo: "ficha_tecnica", categorias: 5, largo: "corto", series: 2 });
  const Componente = componenteDe("ficha_tecnica");
  const r = pieza.resultado;
  const resultado: Resultado | null = r && r.ficha ? { ...r, ficha: fichaDe(r.ficha, filas) } : r;
  return (
    <figure className="arnes-escena" style={{ width: ANCHO }}>
      <figcaption>Cierre con ficha, {filas} filas</figcaption>
      <div className="tb-lam-marco" style={{ width: ANCHO, "--k": ANCHO / 1280 } as CSSProperties}>
        <div
          className="tb-tablero tb-lam"
          data-maqueta="cierre"
          data-estilo={estilo}
          data-margen="normal"
          data-alinear="izquierda"
          data-tb-tema={estilo === "sala" ? "oscuro" : undefined}
          style={{ "--lam-ancho": "1280px", "--lam-alto": "720px" } as CSSProperties}
        >
          <div className="tb-lam-cierre">
            <div className="tb-lam-cierre-txt">
              <span className="tb-lam-marca" aria-hidden="true" />
              <h2 className="tb-lam-titular is-cierre">Ficha técnica</h2>
            </div>
            <div className="tb-lam-slot is-ficha" data-clave="ficha" data-arnes-clave={clave} data-arnes-ancho={9999} data-arnes-alto={0}>
              <div className="tb-lam-bloque" data-tipo="ficha_tecnica">
                <Componente bloque={pieza.bloque} carga={{ estado: "listo", resultado }} contexto={contextoDelArnes("lamina", pieza.contexto)} resaltado={null} />
              </div>
            </div>
          </div>
          <footer className="tb-lam-pie">
            <span className="tb-lam-pie-izq">
              <span className="tb-lam-pie-tit">Estudio de prueba</span>
            </span>
            <span className="tb-lam-num">
              <b>05</b>
              <i>/ 05</i>
            </span>
          </footer>
        </div>
      </div>
    </figure>
  );
}
