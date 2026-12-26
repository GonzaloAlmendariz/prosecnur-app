// Vista previa de una plantilla del equipo de aulas (Entrega › Plantillas del equipo).
// Muestra el libro que sale en la descarga, leído en el motor: una pestaña por hoja y la
// hoja como se ve en la planilla, con letras de columna y números de fila. Antes había que
// bajar el Excel para saber qué hojas y columnas traía.
//
// Contrato de Superficie: el marco (pestañas y grilla) se mantiene mientras carga (C2); la
// espera, el error y la hoja vacía viven dentro del marco (C3); la grilla tiene su propio
// scroll horizontal y nunca empuja el panel (C4).

import { useEffect, useRef, useState } from "react";

import { apiMaterialAulasPlantillaVista, type PiezaDelEquipo, type VistaDePlantilla as Vista } from "../../../api/materialAulasEntrega";
import { mensajeDeError } from "../../../components/errorPresentation";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import "./vistaDePlantilla.css";

/** "A", "B", …, "Z", "AA": la letra de la columna en la planilla. */
export function letraDeColumna(indice: number): string {
  let n = indice + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

type FilaDeHoja = { r: number; celdas: string[] };

/** Las columnas de la planilla: el número de fila y una por letra. La primera fila (cabecera o título) va en negrita. */
function columnasDeHoja(n: number): PulsoTableColumna<FilaDeHoja>[] {
  const numero: PulsoTableColumna<FilaDeHoja> = { id: "fila", encabezado: "", ancho: 44, tipo: "cifra", celda: (f) => <span className="rec-vp-num">{f.r + 1}</span> };
  return [numero, ...Array.from({ length: n }, (_, c): PulsoTableColumna<FilaDeHoja> => ({
    id: `c${c}`,
    encabezado: letraDeColumna(c),
    ancho: 160,
    celda: (f) => (f.r === 0 ? <strong>{f.celdas[c] ?? ""}</strong> : f.celdas[c] ?? ""),
    valor: (f) => f.celdas[c] ?? "",
  }))];
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que la vista deja fuera, en una frase: "Se ven 12 de 41 columnas (hasta la L)". */
export function alcanceDeLaVista(filasVistas: number, totalFilas: number, columnasVistas: number, totalColumnas: number): string {
  const partes: string[] = [];
  if (totalFilas > filasVistas) partes.push(`las primeras ${filasVistas} de ${plural(totalFilas, "fila", "filas")}`);
  if (totalColumnas > columnasVistas) partes.push(`${columnasVistas} de ${plural(totalColumnas, "columna", "columnas")} (hasta la ${letraDeColumna(columnasVistas - 1)})`);
  if (!partes.length) return `La hoja entera: ${plural(totalFilas, "fila", "filas")} y ${plural(totalColumnas, "columna", "columnas")}.`;
  return `Se ven ${partes.join(" y ")}. El Excel trae la hoja completa.`;
}

type Props = {
  pieza: PiezaDelEquipo;
  /** Cambia cuando cambia la entrega: la vista se vuelve a leer. */
  version: string;
};

export function VistaDePlantilla({ pieza, version }: Props) {
  const [vista, setVista] = useState<Vista | null>(null);
  const [error, setError] = useState("");
  const [hoja, setHoja] = useState(0);

  useEffect(() => {
    let vivo = true;
    setVista(null);
    setError("");
    setHoja(0);
    apiMaterialAulasPlantillaVista(pieza)
      .then((v) => { if (vivo) setVista(v); })
      .catch((e: unknown) => {
        if (vivo) setError(mensajeDeError(e, "No se pudo leer la plantilla."));
      });
    return () => { vivo = false; };
  }, [pieza, version]);

  // Con muchas hojas la fila de pestañas se desplaza: la elegida queda siempre a la vista.
  const barra = useRef<HTMLDivElement>(null);
  useEffect(() => {
    barra.current?.querySelector<HTMLElement>('.rec-vp-hojas [aria-checked="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [hoja, vista]);

  const actual = vista?.hojas[hoja] ?? null;
  const columnas = actual ? Math.max(0, ...actual.filas.map((f) => f.length)) : 0;

  return (
    <div className="rec-vp" data-estado={error ? "error" : vista ? "lista" : "cargando"} aria-busy={!vista && !error}>
      <div className="rec-vp-barra" ref={barra}>
        {vista && vista.hojas.length ? (
          <GlidingRadioGroup
            value={hoja}
            options={vista.hojas.map((h, i) => ({ i, nombre: h.nombre }))}
            getOptionValue={(o) => o.i}
            onValueChange={setHoja}
            aria-label="Hojas del libro"
            className="rec-vp-hojas"
          >
            {(o) => <span>{o.nombre}</span>}
          </GlidingRadioGroup>
        ) : (
          <span className="rec-vp-hojas-silueta" aria-hidden />
        )}
        {vista?.archivo ? <span className="rec-vp-archivo" title={vista.archivo}>{vista.archivo}</span> : null}
      </div>
      <div className="rec-vp-hoja">
        {error ? (
          <p className="rec-vp-aviso rec-vp-aviso--error" role="alert">{error}</p>
        ) : !vista ? (
          <p className="rec-vp-aviso" role="status">Leyendo la plantilla</p>
        ) : !actual || !actual.filas.length ? (
          <p className="rec-vp-aviso">Esta hoja sale en blanco.</p>
        ) : (
          <PulsoTable
            ariaLabel={`Hoja ${actual.nombre}`}
            densidad="compacta"
            altoMaximo={420}
            columnas={columnasDeHoja(columnas)}
            filas={actual.filas.map((celdas, r) => ({ r, celdas }))}
            idDeFila={(f) => String(f.r)}
          />
        )}
      </div>
      {actual && actual.filas.length ? (
        <p className="rec-vp-alcance">{alcanceDeLaVista(actual.filas.length, actual.totalFilas, columnas, actual.totalColumnas)}</p>
      ) : null}
    </div>
  );
}
