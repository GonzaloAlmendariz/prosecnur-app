/**
 * Tarjetas de Datos > Cifras y bases: una por pregunta con sus categorías de base pequeña y una por categoría repetida
 * en muchas preguntas (`basePequena.ts`). Todas muestran las primeras filas y despliegan el resto, así las tarjetas de una
 * fila miden lo mismo (pasada fina de la auditoría estética, 09-12).
 */

import { useState, type CSSProperties } from "react";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Filter } from "../../../../vendor/lucide-react";
import type { FilaDeBasePequena, TarjetaDeBasePequena } from "./basePequena";

/** Filas que cada tarjeta muestra sin desplegar. */
export const PRIMERAS_FILAS = 5;

function EnLaBarra() {
  return (
    <span className="tablero-datos-filtro">
      <Filter size={12} aria-hidden="true" />
      En la barra
    </span>
  );
}

function Fila({ fila, umbral, enLaBarra = false }: { fila: FilaDeBasePequena; umbral: number; enLaBarra?: boolean }) {
  return (
    <li>
      <span className="tablero-datos-categoria-nombre" title={fila.nombre}>
        {fila.nombre}
        {enLaBarra ? <EnLaBarra /> : null}
      </span>
      {/* La barra dibuja los casos de R contra el umbral: llena, la categoría dejaría de ser base pequeña. */}
      <span className="tablero-datos-chica-barra" aria-hidden="true">
        <i style={{ transform: `scaleX(${Math.min(1, fila.n / umbral)})` }} />
      </span>
      <span className="tablero-datos-categoria-casos">{formatoConteoDe(fila.n, "caso")}</span>
    </li>
  );
}

function Tarjeta({ tarjeta, umbral }: { tarjeta: TarjetaDeBasePequena; umbral: number }) {
  const [abierta, setAbierta] = useState(false);
  const deCategoria = tarjeta.tipo === "categoria";
  const filas: (FilaDeBasePequena & { enLaBarra?: boolean })[] = tarjeta.filas;
  const visibles = abierta ? filas : filas.slice(0, PRIMERAS_FILAS);
  const resto = tarjeta.filas.length - PRIMERAS_FILAS;
  const unidad = deCategoria ? "pregunta" : "categoría";
  return (
    <Panel variant="subtle" noPadding className="tablero-datos-chica" aria-label={tarjeta.titulo} data-tipo={tarjeta.tipo}>
      <span className="tablero-datos-chica-pregunta">
        <strong>{tarjeta.titulo}</strong>
        {deCategoria ? <span className="tablero-datos-chica-cuenta">{`en ${formatoConteoDe(tarjeta.filas.length, "pregunta")}`}</span> : null}
        {tarjeta.tipo === "pregunta" && tarjeta.enLaBarra ? <EnLaBarra /> : null}
      </span>
      <ul className="tablero-datos-chica-categorias">
        {visibles.map((f) => (
          <Fila key={f.clave} fila={f} umbral={umbral} enLaBarra={f.enLaBarra === true} />
        ))}
      </ul>
      {resto > 0 ? (
        <PulsoButton variant="secondary" size="sm" className="tablero-datos-chica-mas" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          {abierta ? "Ver menos" : `Ver las ${formatoConteoDe(tarjeta.filas.length, unidad)}`}
        </PulsoButton>
      ) : null}
    </Panel>
  );
}

export function TarjetasDeBasePequena({ tarjetas, umbral }: { tarjetas: readonly TarjetaDeBasePequena[]; umbral: number }) {
  return (
    // Tres columnas como las cifras de "Efecto en el estudio", debajo: las tarjetas caen en las mismas líneas. Con una o
    // dos, la mitad del ancho cada una (a lo ancho entero, las barras de una sola tarjeta quedaban lejos de su rótulo).
    <ul
      className="tablero-datos-chicas"
      aria-label="Categorías con base pequeña"
      data-qa-geometry-group="tablero/datos/chicas"
      data-qa-geometry-contract="intrinsic"
      style={{ "--tb-chicas-columnas": Math.max(2, Math.min(3, tarjetas.length)) } as CSSProperties}
    >
      {tarjetas.map((t) => (
        <li key={t.clave}>
          <Tarjeta tarjeta={t} umbral={umbral} />
        </li>
      ))}
    </ul>
  );
}
