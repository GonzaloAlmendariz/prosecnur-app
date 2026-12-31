// Impresos de la campaña telefónica, en A4 vertical, con el diálogo del sistema (que también guarda como PDF):
//
// - Guion de llamada: los pasos numerados, las respuestas a las objeciones y el catálogo de estados por clase.
// - Fichas de operador (con `operadores`): una hoja por operador con sus casos por cuota, dónde trabaja, el guion
//   con su nombre ya puesto y el catálogo de estados. Sin datos personales: los casos viven en el libro de barrido.
//
// Mismo mecanismo que la copia para imprimir del Dashboard: un portal fuera de la pantalla que, al imprimir, es lo
// único que se ve (`useImpresion.ts`).

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { fechaLarga } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { estudioEnLaLlamada, ROTULO_DE_CLASE, statusPorClase, type BorradorDelGuion } from "../telefonica/guion/modeloGuion";
import { TextoConCampos } from "../telefonica/guion/VistaDelOperador";
import "./impreso.css";
import { useImpresion } from "./useImpresion";

export type FichaDeOperador = { nombre: string; casos: number; cuotas: { valor: string; casos: number }[] };

type Props = {
  campana: string;
  estudio: string;
  borrador: BorradorDelGuion;
  config: ConfigTelefonica;
  /** Con operadores, una ficha por operador; sin ellos, el guion. */
  operadores?: FichaDeOperador[];
  /** Nombre de la variable de cuota, para la tabla de la ficha. */
  variableDeCuota?: string;
  alTerminar: () => void;
  /** Abre el diálogo del sistema; por defecto `window.print`. */
  imprimir?: () => void;
};

function Cabecera({ antetitulo, titulo, sub }: { antetitulo: string; titulo: string; sub: string }) {
  return (
    <header className="rec-imp-cabeza">
      <p className="rec-imp-antetitulo">{antetitulo}</p>
      <h1 className="rec-imp-titulo">{titulo}</h1>
      <p className="rec-imp-sub">{sub}</p>
    </header>
  );
}

function Pasos({ borrador, valores }: { borrador: BorradorDelGuion; valores: Record<string, string> }) {
  return (
    <ol className="rec-imp-pasos">
      {borrador.pasos.map((p, i) => (
        <li key={p.id} className="rec-imp-paso">
          <span className="rec-imp-num">{i + 1}</span>
          <div>
            <h3 className="rec-imp-paso-titulo">{p.titulo}{p.indicacion ? ", no se lee" : ""}</h3>
            <p className={`rec-imp-paso-texto${p.indicacion ? " is-indicacion" : ""}`}><TextoConCampos texto={p.texto} valores={valores} /></p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Objeciones({ borrador, valores }: { borrador: BorradorDelGuion; valores: Record<string, string> }) {
  if (!borrador.objeciones.length) return null;
  return (
    <section className="rec-imp-bloque">
      <h2 className="rec-imp-h2">Objeciones frecuentes</h2>
      <table className="rec-imp-tabla">
        <thead><tr><th>Si la persona dice</th><th>El operador responde</th></tr></thead>
        <tbody>
          {borrador.objeciones.map((o) => (
            <tr key={o.id}><td>"{o.objecion}"</td><td><TextoConCampos texto={o.respuesta} valores={valores} /></td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function MensajeDeWhatsapp({ config }: { config: ConfigTelefonica }) {
  if (!config.speech_whatsapp.trim()) return null;
  return (
    <section className="rec-imp-bloque">
      <h2 className="rec-imp-h2">Si no contesta: mensaje de WhatsApp</h2>
      <p className="rec-imp-nota rec-imp-whatsapp">{config.speech_whatsapp}</p>
    </section>
  );
}

function CatalogoDeStatus({ config }: { config: ConfigTelefonica }) {
  // En el orden de la lista desplegable del libro, que es donde el operador los busca.
  const filas = statusPorClase(config.status).flatMap((g) => g.status.map((s) => ({ ...s, clase: g.clase }))).sort((a, b) => a.orden - b.orden);
  if (!filas.length) return null;
  return (
    <section className="rec-imp-bloque">
      <h2 className="rec-imp-h2">Catálogo de estados</h2>
      <table className="rec-imp-tabla rec-imp-status">
        <thead><tr><th>N.º</th><th>Estado</th><th>Cuándo se usa</th><th>Clase</th></tr></thead>
        <tbody>
          {filas.map((s) => (
            <tr key={s.codigo} className={`is-${s.clase}`}>
              <td className="rec-imp-codigo">{s.orden}</td>
              <td>{s.status}</td>
              <td>{s.definicion}</td>
              <td>{ROTULO_DE_CLASE[s.clase]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Pie({ campana }: { campana: string }) {
  return <footer className="rec-imp-pie">{campana}, impreso el {fechaLarga(new Date())}</footer>;
}

function Hoja({ children }: { children: ReactNode }) {
  return <section className="rec-imp-hoja">{children}</section>;
}

const RELLAMADA = ["Fecha de rellamada", "Hora de rellamada"] as const;

/** Dónde anota el operador la llamada acordada: las dos columnas de rellamada que el libro lleva o, sin ellas, la observación. */
export function dondeSeAnotaLaRellamada(config: Pick<ConfigTelefonica, "columnas" | "observacion">): string {
  const lleva = RELLAMADA.filter((n) => config.columnas.some((c) => c.nombre === n && c.incluida));
  return lleva.length ? `anótala en ${lleva.join(" y ")}` : `anota la fecha y la hora en ${config.observacion}`;
}

export function ImpresionDelGuion({ campana, estudio, borrador, config, operadores, variableDeCuota, alTerminar, imprimir }: Props) {
  useImpresion(alTerminar, true, imprimir);

  const sheets = config.barrido.construido ? config.barrido.url : null;
  const contenido = operadores ? (
    operadores.map((op) => {
      const valores = { Operador: op.nombre, Estudio: estudioEnLaLlamada(borrador, estudio) };
      return (
        <Hoja key={op.nombre}>
          <Cabecera antetitulo="Ficha del operador" titulo={op.nombre} sub={`${estudio ? `${estudio}, ` : ""}${campana}`} />
          <div className="rec-imp-resumen">
            <div className="rec-imp-cifra"><span className="rec-imp-cifra-num">{formatoConteo(op.casos)}</span><span>{op.casos === 1 ? "caso asignado" : "casos asignados"}</span></div>
            <table className="rec-imp-tabla rec-imp-cuotas">
              <thead><tr><th>{variableDeCuota || "Cuota"}</th><th className="is-num">Casos</th></tr></thead>
              <tbody>
                {op.cuotas.filter((c) => c.casos > 0).map((c) => (
                  <tr key={c.valor}><td>{c.valor}</td><td className="is-num">{formatoConteo(c.casos)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rec-imp-nota">
            Tus casos están en el libro de barrido, filtrados por Responsable. Registra cada intento con su estado. Si acuerdas otra llamada, {dondeSeAnotaLaRellamada(config)}.
            {sheets ? <><br />Libro de barrido: {sheets}</> : null}
          </p>
          <section className="rec-imp-bloque">
            <h2 className="rec-imp-h2">Guion de llamada</h2>
            <Pasos borrador={borrador} valores={valores} />
          </section>
          <Objeciones borrador={borrador} valores={valores} />
          <MensajeDeWhatsapp config={config} />
          <CatalogoDeStatus config={config} />
          <Pie campana={campana} />
        </Hoja>
      );
    })
  ) : (
    <Hoja>
      <Cabecera antetitulo="Guion de llamada" titulo={campana} sub={estudio} />
      <Pasos borrador={borrador} valores={{ Estudio: estudioEnLaLlamada(borrador, estudio) }} />
      <Objeciones borrador={borrador} valores={{ Estudio: estudioEnLaLlamada(borrador, estudio) }} />
      <MensajeDeWhatsapp config={config} />
      <CatalogoDeStatus config={config} />
      <Pie campana={campana} />
    </Hoja>
  );

  return createPortal(<div className="rec-impresion" aria-hidden="true">{contenido}</div>, document.body);
}
