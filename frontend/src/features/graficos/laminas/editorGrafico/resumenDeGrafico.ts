// Lo que la cabecera del panel dice del gráfico que se edita: cuántas piezas dibuja y de qué son, contadas en la misma
// maqueta que se ve en la lámina. Sin dibujo no dice nada.

import type { DibujoMaqueta } from "../../../../api/graficosMaqueta";
import { formatoConteo } from "../../../../lib/formatoNumero";

const de = (n: number, uno: string, varios: string): string => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
const barrasDe = (d: DibujoMaqueta): number => (d.forma === "escala" || d.forma === "divergente" ? d.filas.length : 0);
const respuestas = (n: number): string => de(n, "respuesta", "respuestas");

export function resumenDeGrafico(d: DibujoMaqueta | undefined): string | null {
  switch (d?.forma) {
    case "partes": {
      const barras = d.partes.reduce((n, p) => n + barrasDe(p.dibujo), 0);
      return [de(d.partes.length, "bloque", "bloques"), ...(barras ? [de(barras, "barra", "barras")] : [])].join(", ");
    }
    case "escala": {
      // El tramo de lo que falta para el 100 % no es una respuesta.
      const n = d.parcial ? d.categorias.filter((c) => c.leyenda).length : d.categorias.length;
      return [de(d.filas.length, "barra", "barras"), ...(n ? [respuestas(n)] : [])].join(", ");
    }
    case "divergente": return `${de(d.filas.length, "barra", "barras")}, ${respuestas(d.categorias.length)}`;
    case "barras": return de(d.filas.length, d.punto ? "fila" : "barra", d.punto ? "filas" : "barras");
    case "torta": return respuestas(d.partes.length);
    case "grupos": return `${respuestas(d.filas.length)}, ${de(d.series.length, "grupo", "grupos")}`;
    case "calor":
    case "tabla": return `${de(d.filas.length, "fila", "filas")}, ${de(d.columnas.length, "columna", "columnas")}`;
    case "cuadrantes": return de(d.puntos.length, "punto", "puntos");
    case "brecha": if (d.barras) return de(d.filas.length, "barra", "barras"); return `${de(d.filas.length, "fila", "filas")}, ${de(d.grupos.length, "punto por fila", "puntos por fila")}`;
    case "serie": return `${de(d.series.length, "línea", "líneas")}, ${de(d.periodos.length, "medición", "mediciones")}`;
    case "radar": return `${de(d.ejes.length, "eje", "ejes")}, ${de(d.grupos.length, "línea", "líneas")}`;
    case "histograma": return de(d.filas.length || d.rotulos.length, "intervalo", "intervalos");
    case "nube": return de(d.palabras.length, "palabra", "palabras");
    case "mapa": return de(d.filas.length, "área en la lista", "áreas en la lista");
    case "rango":
    case "puntos": return de(d.filas.length, "fila", "filas");
    case "paneles": if (d.vertical) return `${respuestas(d.filas.length)}, ${de(d.columnas.length, "panel", "paneles")}`; return `${de(d.filas.length, "fila", "filas")}, ${de(d.columnas.length, "columna", "columnas")}`;
    case "pendiente": return `${de(d.filas.length, "línea", "líneas")}, ${de(d.mediciones.length, "medición", "mediciones")}`;
    case "anios": return `${de(d.paneles.length, "panel", "paneles")}, ${de(d.mediciones.length, "medición", "mediciones")}`;
    default: return null;
  }
}
