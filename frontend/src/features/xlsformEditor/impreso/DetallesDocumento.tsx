// Formato, Lógica y Contenido de la pestaña «Impreso». Los controles son los del diálogo «Configurar PDF» que la
// pestaña reemplaza (2026-10-15), repartidos en tarjetas; el estado y su persistencia no cambian.

import { useState } from "react";
import {
  ChevronDown,
  Columns2,
  GitBranch,
  LayoutTemplate,
  Route,
  ShieldCheck,
  Square,
  Table2,
  type LucideIcon,
} from "../../../vendor/lucide-react";
import type { ConsentQuestion } from "../parsing/detectConsentQuestions";
import {
  MIN_MAX_OPTIONS_PER_QUESTION,
  parseMaxOptionsPerQuestion,
  type PdfDialogState,
} from "../shell/pdfExportPreference";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { InterruptorImpreso, TarjetaImpreso } from "./TarjetaImpreso";

const MIN_MAX_OPCIONES = MIN_MAX_OPTIONS_PER_QUESTION;

/** ""Enunciado (código)"", el mismo formato de ""Ajustar otra pregunta"". */
export function rotuloPregunta(nombre: string, enunciado: string, largo = 60): string {
  const texto = enunciado.replace(/\s+/g, " ").trim();
  if (!texto) return nombre;
  const corto = texto.length > largo ? `${texto.slice(0, largo - 1).trimEnd()}…` : texto;
  return `${corto} (${nombre})`;
}

type Actualizar = (patch: Partial<PdfDialogState>) => void;

type OpcionTarjeta<V> = { valor: V; icono: LucideIcon; titulo: string; detalle: string };

function Opciones<V extends string | number>({ etiqueta, valor, opciones, onElegir }: {
  etiqueta: string;
  valor: V;
  opciones: readonly OpcionTarjeta<V>[];
  onElegir: (v: V) => void;
}) {
  return (
    <div className={`pulso-xf-pdf-cards${opciones.length === 3 ? " pulso-xf-pdf-cards--tres" : ""}`} role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => {
        const Icono = o.icono;
        const activa = o.valor === valor;
        return (
          <button
            key={String(o.valor)}
            type="button"
            role="radio"
            aria-checked={activa}
            className={`pulso-xf-pdf-card${activa ? " is-active" : ""}`}
            onClick={() => onElegir(o.valor)}
          >
            <span className="pulso-xf-pdf-card-icon"><Icono size={18} /></span>
            <span className="pulso-xf-pdf-card-text">
              <strong>{o.titulo}</strong>
              <em>{o.detalle}</em>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const COLUMNAS: readonly OpcionTarjeta<1 | 2 | "auto">[] = [
  { valor: 1, icono: Square, titulo: "Una columna", detalle: "Preguntas a lo ancho de la página." },
  { valor: 2, icono: Columns2, titulo: "Dos columnas", detalle: "Compacto, más preguntas por hoja." },
  { valor: "auto", icono: LayoutTemplate, titulo: "Automáticas", detalle: "Dos, y una donde una tabla no cabe." },
];

const ANCHO_MATRICES: readonly OpcionTarjeta<"full" | "column">[] = [
  { valor: "full", icono: Table2, titulo: "Ancho completo", detalle: "Las tablas ocupan todo el ancho de la página." },
  { valor: "column", icono: Columns2, titulo: "Una columna", detalle: "Las matrices fluyen dentro de una columna." },
];

const LOGICA: readonly OpcionTarjeta<"saltos" | "condiciones">[] = [
  { valor: "saltos", icono: Route, titulo: "Saltos", detalle: 'En la opción: "pase a la pregunta 26".' },
  { valor: "condiciones", icono: GitBranch, titulo: "Condiciones", detalle: 'Antes de la pregunta: "Filtro: aplique solo si…".' },
];

export function DetalleFormato({ estado, actualizar, tituloDelFormulario, nombreDeRespaldo = "" }: {
  estado: PdfDialogState;
  actualizar: Actualizar;
  /** El `form_title` del formulario: es lo que se imprime si el campo queda vacío. */
  tituloDelFormulario: string;
  /** Sin `form_title`, el nombre de la biblioteca que se imprime en su lugar. */
  nombreDeRespaldo?: string;
}) {
  const pista = tituloDelFormulario
    ? `Si lo dejas vacío se imprime "${tituloDelFormulario}".`
    : nombreDeRespaldo
      ? `El formulario no tiene título en Ajustes: si lo dejas vacío se imprime "${nombreDeRespaldo}".`
      : "El formulario no tiene título en Ajustes: escribe el que se imprime.";
  return (
    <>
      <TarjetaImpreso id="imp-titulo" titulo="Portada" ayuda="Título, institución y periodo de la primera página.">
        <PulsoField label="Título impreso" hint={pista}>
          <PulsoInput
            value={estado.documentTitle}
            placeholder={tituloDelFormulario || nombreDeRespaldo || "Título del formulario"}
            onChange={(e) => actualizar({ documentTitle: e.target.value })}
          />
        </PulsoField>
        <PulsoFieldRow geometryGroup="xlsform/impreso-portada">
          <PulsoField label="Institución">
            <PulsoInput value={estado.institution} placeholder="Ej. Equipo de campo"
              onChange={(e) => actualizar({ institution: e.target.value })} />
          </PulsoField>
          <PulsoField label="Periodo">
            <PulsoInput value={estado.period} placeholder="Ej. 2026-2"
              onChange={(e) => actualizar({ period: e.target.value })} />
          </PulsoField>
        </PulsoFieldRow>
        <InterruptorImpreso
          activo={estado.controlBlock}
          titulo="Bloque de control"
          detalle="Encuestador, fecha y supervisor, con línea para escribir."
          onCambiar={(v) => actualizar({ controlBlock: v })}
        />
      </TarjetaImpreso>
      <TarjetaImpreso id="imp-columnas" titulo="Columnas">
        <Opciones etiqueta="Columnas" valor={estado.columns} opciones={COLUMNAS} onElegir={(columns) => actualizar({ columns })} />
      </TarjetaImpreso>
      <TarjetaImpreso id="imp-cabecera" titulo="Cabecera" ayuda="Se repite arriba de cada página.">
        <InterruptorImpreso
          activo={estado.showQuestionnaireNumber}
          titulo="Número de cuestionario"
          detalle="Imprime los recuadros de N.º en la cabecera."
          onCambiar={(v) => actualizar({ showQuestionnaireNumber: v })}
        />
        <InterruptorImpreso
          activo={estado.showHeaderTitle}
          titulo="Título en la cabecera"
          detalle="Repite el título del formulario arriba de cada página."
          onCambiar={(v) => actualizar({ showHeaderTitle: v })}
        />
      </TarjetaImpreso>
      <TarjetaImpreso id="imp-ancho" titulo="Ancho de matrices" ayuda="Vale para todas las tablas del cuestionario.">
        <Opciones etiqueta="Ancho de matrices" valor={estado.matrixLayout} opciones={ANCHO_MATRICES} onElegir={(matrixLayout) => actualizar({ matrixLayout })} />
      </TarjetaImpreso>
    </>
  );
}

export function DetalleLogica({ estado, actualizar, consentimiento, plano }: {
  estado: PdfDialogState;
  plano: (texto: string) => string;
  actualizar: Actualizar;
  consentimiento: readonly ConsentQuestion[];
}) {
  const valorConsent = consentimiento.some((q) => q.name === estado.consentVar) ? estado.consentVar : "";
  return (
    <>
      <TarjetaImpreso id="imp-logica" titulo="Formato de la lógica">
        <Opciones etiqueta="Lógica" valor={estado.logicLanguage} opciones={LOGICA} onElegir={(logicLanguage) => actualizar({ logicLanguage })} />
      </TarjetaImpreso>
      <TarjetaImpreso
        id="imp-consentimiento"
        titulo="Consentimiento"
        ayuda='Se asume que todo el formulario depende del consentimiento: sus condiciones no se repiten y su rechazo marca "Termina la encuesta".'
      >
        <div className="pulso-xf-pdf-control pulso-xf-pdf-control--consent">
          <label htmlFor="pulso-xf-imp-consent">
            <ShieldCheck size={14} aria-hidden="true" /> Variable de consentimiento
          </label>
          <div className="pulso-xf-pdf-select-wrap">
            <select
              id="pulso-xf-imp-consent"
              className="pulso-xf-pdf-select"
              value={valorConsent}
              onChange={(e) => actualizar({ consentVar: e.target.value })}
            >
              <option value="">Ninguna</option>
              {consentimiento.map((q) => (
                <option key={q.name} value={q.name}>{rotuloPregunta(q.name, plano(q.label))}</option>
              ))}
            </select>
            <ChevronDown size={14} aria-hidden="true" className="pulso-xf-pdf-select-caret" />
          </div>
        </div>
      </TarjetaImpreso>
    </>
  );
}

export function DetalleContenido({ estado, actualizar }: { estado: PdfDialogState; actualizar: Actualizar }) {
  const [borrador, setBorrador] = useState(String(estado.maxOptionsPerQuestion));
  // Un valor bajo el mínimo no vuelve en silencio al anterior: se ajusta al mínimo y se avisa.
  const [ajustado, setAjustado] = useState(false);
  const confirmar = () => {
    const n = Number(borrador.trim());
    if (Number.isFinite(n) && borrador.trim() !== "" && n < MIN_MAX_OPCIONES) {
      actualizar({ maxOptionsPerQuestion: MIN_MAX_OPCIONES });
      setBorrador(String(MIN_MAX_OPCIONES));
      setAjustado(true);
      return;
    }
    setBorrador(String(parseMaxOptionsPerQuestion(borrador) ?? estado.maxOptionsPerQuestion));
  };
  return (
    <>
      <TarjetaImpreso id="imp-instrucciones" titulo="Instrucciones" ayuda="La banda que abre el cuestionario.">
        <InterruptorImpreso
          activo={estado.defaultIntro}
          titulo="Instrucciones al inicio"
          detalle='Banda "INSTRUCCIONES" si el formulario no trae introducción propia.'
          onCambiar={(v) => actualizar({ defaultIntro: v })}
        />
      </TarjetaImpreso>
      <TarjetaImpreso id="imp-escalas" titulo="Escalas Likert" ayuda="Acuerdo, satisfacción, frecuencia y otras escalas de opinión.">
        <InterruptorImpreso
          activo={estado.likertHorizontal}
          titulo="Escalas en fila"
          detalle="Cada categoría en una celda, con su código debajo. Apagado, van en lista."
          onCambiar={(v) => actualizar({ likertHorizontal: v })}
        />
      </TarjetaImpreso>
      <TarjetaImpreso id="imp-opciones" titulo="Opciones por pregunta" ayuda="Con más opciones, la pregunta sale con casilla de código.">
        <div className="pulso-xf-pdf-switch-row pulso-xf-pdf-number-row">
          <label className="pulso-xf-pdf-switch-text" htmlFor="pulso-xf-imp-max-options">
            <strong>Máximo de opciones impresas</strong>
            <em id="pulso-xf-imp-max-options-aviso" className={ajustado ? "pulso-xf-imp-aviso" : undefined} role={ajustado ? "status" : undefined}>
              {ajustado ? `Mínimo ${MIN_MAX_OPCIONES}. Se ajustó.` : `Mínimo ${MIN_MAX_OPCIONES}.`}
            </em>
          </label>
          <input
            id="pulso-xf-imp-max-options"
            type="number"
            inputMode="numeric"
            min={MIN_MAX_OPCIONES}
            step={1}
            className="pulso-xf-pdf-input pulso-xf-pdf-number"
            aria-describedby="pulso-xf-imp-max-options-aviso"
            value={borrador}
            onChange={(e) => {
              setBorrador(e.target.value);
              setAjustado(false);
              const n = parseMaxOptionsPerQuestion(e.target.value);
              if (n !== null) actualizar({ maxOptionsPerQuestion: n });
            }}
            onBlur={confirmar}
            onKeyDown={(e) => { if (e.key === "Enter") confirmar(); }}
          />
        </div>
      </TarjetaImpreso>
    </>
  );
}
