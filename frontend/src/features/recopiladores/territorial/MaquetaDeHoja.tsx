// Maquetas de las hojas de papel de una UMP (pasada de diseño, 2 nov 2026): la hoja de
// ruteo, la de consolidados y la de zona, armadas con los datos de la UMP elegida y sin
// generar nada en el servidor. Mismo lenguaje que `MaquetaFicha`; el PDF real se pide
// desde el panel de al lado.

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { MapaDeZona } from "./MapaDeZona";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import "./maquetaFicha.css";
import "./maquetaDeHoja.css";

const rango = (u: UnidadTerritorial) =>
  u.rango_inicio !== null && u.rango_fin !== null ? `${u.rango_inicio} a ${u.rango_fin}` : "—";

function Cabecera({ unidad, titulo }: { unidad: UnidadTerritorial; titulo: string }) {
  return (
    <header className="rec-maqueta-cab">
      <span>
        <strong>{titulo}</strong>
        <small>{nombreDistrito(unidad.distrito)}, zona {unidad.zona ? rotuloZona(unidad.zona) : "—"}, manzana {unidad.manzana || "—"}</small>
      </span>
      <span className="rec-maqueta-codigo">
        <b>{unidad.label}</b>
        <small>Encuestas {rango(unidad)}</small>
      </span>
    </header>
  );
}

/** Dirección y nombre se escriben a mano y llevan más ancho, como en el papel. Ninguna columna baja del ancho de su
 * palabra más larga: "Resultado" no se parte en "Res/ulta/do". */
const ANCHAS = new Set(["Dirección", "Nombre"]);

/**
 * Las columnas del registro de encuestados en el orden del PDF (collection_territorial_papel.R ~385): las opcionales
 * del estudio (extras_consolidado) sólo si están activas y el criterio si existe.
 */
export function columnasDeRegistro(extras: readonly string[], criterio = ""): string[] {
  return [
    "Cuestionario", ...(extras.includes("manzana") ? ["Mz."] : []), "Nombre", "Edad", "Sexo",
    ...(criterio.trim() ? [criterio.trim()] : []), ...(extras.includes("nse") ? ["NSE"] : []),
    "Dirección", "Teléfono", "Hora de inicio", ...(extras.includes("hora_final") ? ["Hora final"] : []),
  ];
}

/** `primera`: lo que ya sale impreso en la primera columna de cada fila (los n.º de cuestionario del registro). */
function FilasVacias({ columnas, filas, primera = [] }: { columnas: readonly string[]; filas: number; primera?: readonly (string | number)[] }) {
  // Grilla y no <table>: es un dibujo de la hoja, no datos (ratchet tablasDelKit).
  const n = Math.max(filas, primera.length);
  return (
    <div className="rec-maqueta-filas" data-qa-geometry-group="material-campo/territorial/maqueta-filas" data-qa-geometry-contract="intrinsic" style={{ gridTemplateColumns: columnas.map((c, i) => (ANCHAS.has(c) && columnas.indexOf(c) === i ? "minmax(min-content, 2.4fr)" : "minmax(min-content, 1fr)")).join(" ") }} aria-hidden>
      {columnas.map((c, i) => <b key={`${i}-${c}`}>{c}</b>)}
      {Array.from({ length: n * columnas.length }, (_, i) => {
        const fila = Math.floor(i / columnas.length);
        return i % columnas.length === 0 && fila < primera.length ? <i key={i} className="es-impreso">{primera[fila]}</i> : <i key={i} />;
      })}
    </div>
  );
}

/**
 * `encuestador`: el nombre de la asignación (sale impreso); `null` sin encuestador (va a mano); `undefined` si no se
 * leyó la asignación (se describe la regla).
 */
/**
 * Las columnas de la hoja de ruteo en el orden del PDF (collection_territorial_papel.R ~294): las opcionales sólo si
 * están activas y el criterio del estudio si existe. Rótulos cortos: es un dibujo de la hoja.
 */
export function columnasDeRuteo(extras: readonly string[], criterio = ""): string[] {
  return [
    "N°", ...(extras.includes("manzana") ? ["Mz."] : []), "Dirección", "N.º", "Resultado", "Nombre", "Edad", "Sexo",
    ...(criterio.trim() ? [criterio.trim()] : []),
    ...(extras.includes("cuestionario") ? ["N.º de encuesta"] : []),
    ...(extras.includes("supervision") ? ["SUP."] : []),
  ];
}

export function MaquetaDeRuteo({ unidad, caras, encuestador, extras = [], criterio = "" }: {
  unidad: UnidadTerritorial; caras: number; encuestador?: string | null; extras?: readonly string[]; criterio?: string;
}) {
  const columnas = columnasDeRuteo(extras, criterio);
  return (
    <div className={`rec-maqueta rec-maqueta--hoja${caras === 2 ? " rec-maqueta--doble" : ""}`} data-qa-geometry-group="material-campo/territorial/maqueta-ruteo" data-qa-geometry-contract="intrinsic" aria-label={`Estructura de la hoja de ruteo de ${unidad.label}`}>
      <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/maqueta-cara-1" data-qa-geometry-contract="intrinsic">
        <span className="rec-maqueta-cara-rotulo">{caras === 1 ? "Una cara" : "Cara 1 de 2"}</span>
        <Cabecera unidad={unidad} titulo="Hoja de ruteo" />
        <section className="rec-maqueta-bloque">
          <h4>Encuestador asignado</h4>
          {encuestador ? (
            <p className="rec-maqueta-dato">{encuestador}</p>
          ) : encuestador === null ? (
            <p>Sin encuestador en la Entrega: va a mano.</p>
          ) : (
            <p>Sale impreso con el de la asignación de la Entrega; si falta, va a mano.</p>
          )}
        </section>
        <section className="rec-maqueta-bloque">
          <h4>Una fila por vivienda visitada</h4>
          <FilasVacias columnas={columnas} filas={12} />
        </section>
      </div>
      {/* A doble cara, la segunda sólo sigue la tabla, con lo justo arriba para no confundir la hoja (como el PDF,
          collection_territorial_papel.R ~320). Al lado, así la pantalla ancha no deja media vista vacía. */}
      {caras === 2 ? (
        <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/maqueta-cara-2" data-qa-geometry-contract="intrinsic">
          <span className="rec-maqueta-cara-rotulo">Cara 2 de 2</span>
          <p className="rec-maqueta-sigue"><b>Hoja de ruteo, {unidad.label}</b>, cara 2 de 2</p>
          <section className="rec-maqueta-bloque">
            <h4>Sigue la tabla</h4>
            <FilasVacias columnas={columnas} filas={16} />
          </section>
        </div>
      ) : null}
    </div>
  );
}

const CODIGOS = ["1", "2", "3", "4", "5", "6", "7", "8", "99"] as const;

/** `codigos`: los del estudio (formatos); sin ellos, el juego por defecto 1 a 8 y 99. */
export function MaquetaDeConsolidados({ unidad, extras = [], criterio = "", codigos }: {
  unidad: UnidadTerritorial; extras?: readonly string[]; criterio?: string; codigos?: readonly { codigo: string; grupo: string }[];
}) {
  const visitas = codigos?.length ? codigos : CODIGOS.map((c) => ({ codigo: c, grupo: c === "8" ? "efectiva" : "" }));
  const inicio = unidad.rango_inicio;
  const fin = unidad.rango_fin;
  const numerados = inicio !== null && fin !== null && fin >= inicio ? Array.from({ length: Math.min(fin - inicio + 1, 24) }, (_, i) => inicio + i) : [];
  return (
    <div className="rec-maqueta rec-maqueta--hoja rec-maqueta--registro" aria-label={`Estructura de la hoja de consolidados de ${unidad.label}`}>
      <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/maqueta-cierre" data-qa-geometry-contract="intrinsic">
        <span className="rec-maqueta-cara-rotulo">Cierre del recorrido</span>
        <Cabecera unidad={unidad} titulo="Hoja de consolidados" />
        <section className="rec-maqueta-bloque">
          <h4>Visitas por código de resultado</h4>
          <div className="rec-maqueta-codigos">
            {visitas.map((c) => (
              <span key={c.codigo} data-efectiva={c.grupo === "efectiva" || undefined}><b>{c.codigo}</b><i aria-hidden /></span>
            ))}
          </div>
          <p>Con las no aplicadas, las efectivas y el total de intentos al pie.</p>
        </section>
        <section className="rec-maqueta-bloque">
          <h4>Registro de encuestados</h4>
          {/* Las columnas del PDF, con los n.º de cuestionario de la UMP ya impresos en la primera. */}
          <FilasVacias columnas={columnasDeRegistro(extras, criterio)} filas={8} primera={numerados} />
        </section>
      </div>
    </div>
  );
}

export function MaquetaDeZona({ unidades, zona }: { unidades: readonly UnidadTerritorial[]; zona: string }) {
  const titulares = unidades.filter((u) => u.role === "titular");
  const reemplazos = unidades.filter((u) => u.role !== "titular");
  const primera = unidades[0];
  return (
    <div className="rec-maqueta rec-maqueta--zona" aria-label={`Estructura de la hoja de la zona ${zona}`}>
      <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/maqueta-apaisada" data-qa-geometry-contract="intrinsic">
        <span className="rec-maqueta-cara-rotulo">Página apaisada</span>
        <header className="rec-maqueta-cab">
          <span>
            <strong>Hoja de zona</strong>
            <small>{primera ? nombreDistrito(primera.distrito) : "Sin distrito"}, zona {zona ? rotuloZona(zona) : "sin código"}</small>
          </span>
          <span className="rec-maqueta-codigo">
            <b>{titulares.length} {titulares.length === 1 ? "ruta" : "rutas"}</b>
            <small>{reemplazos.length} de reemplazo</small>
          </span>
        </header>
        <div className="rec-maqueta-zona">
          <MapaDeZona ubigeo={primera?.ubigeo ?? ""} zona={zona} titulares={titulares} reemplazos={reemplazos} />
          <section className="rec-maqueta-bloque">
            <h4>Rutas</h4>
            <ol className="rec-maqueta-rutas">
              {titulares.map((u) => <li key={u.unit_id}><b>{u.label}</b><span>manzana {u.manzana || "—"}</span></li>)}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
