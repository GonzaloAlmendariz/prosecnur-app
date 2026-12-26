// Entrega › Plantillas del equipo (campaña de aulas; etapa 3, ADR 0122 §11). Las
// plantillas que llena el equipo de aulas salen de Material: el libro (Aulas Agendadas y
// Aulas Aplicadas) en blanco con las aulas de la entrega, y la disponibilidad de los
// aplicadores. La lectura y el seguimiento siguen en Monitoreo, que consulta esta entrega
// con su sello en vez de que Material le escriba el plan.
//
// Contrato de Superficie: una tarjeta a todo el ancho (C1); cada una contiene su vacío y su
// error (C3); el scroll es del panel de la sección (C4). Debajo, la vista previa de la
// plantilla elegida: sus hojas como se ven en la planilla, sin bajar el Excel.

import { useEffect, useState } from "react";

import { Link } from "react-router-dom";

import { apiMaterialAulasEntrega, apiMaterialAulasPlantilla, type EntregaDeAulas, type PiezaDelEquipo } from "../../api/materialAulasEntrega";
import { mensajeDeError } from "../../components/errorPresentation";
import { ContenedorEntregable } from "../../components/entregables/ContenedorEntregable";
import type { Articulo } from "../../components/entregables/generacionModelo";
import { useGeneracion } from "../../components/entregables/useGeneracion";
import { Panel } from "../../components/Panel";
import { PulsoButton } from "../../components/PulsoButton";
import { serializarDireccion } from "../../lib/navegacion/direccion";
import { Download, Eye, FileSpreadsheet } from "../../vendor/lucide-react";
import { VistaDePlantilla } from "./aulas/VistaDePlantilla";
import "./styles/plantillas-equipo.css";
import { FormatoDeSalida, FormatosDeSalida } from "./PaquetesAulasTablero";
import { MODULO_MATERIAL } from "./entregas/modeloEntrega";

const PIEZAS: readonly { pieza: PiezaDelEquipo; titulo: string; articulo: Articulo; llena: string; requiereEntrega: boolean }[] = [
  { pieza: "libro", titulo: "Libro del equipo", articulo: "el", llena: "Aulas Agendadas (fecha, hora y aplicador de cada aula) y Aulas Aplicadas (el parte)", requiereEntrega: true },
  { pieza: "disponibilidad", titulo: "Disponibilidad de aplicadores", articulo: "la", llena: "Qué días y franjas puede cada aplicador", requiereEntrega: false },
  // R7 del mapa de responsabilidades (2 nov 2026): la asignación con la que campo empieza.
  { pieza: "asignacion", titulo: "Asignación inicial de aplicadores", articulo: "la", llena: "Qué aplicador va a cada aula titular, elegido de la lista del equipo", requiereEntrega: true },
];

/** Donde Monitoreo rehace el reparto de cada día sobre la agenda (control, no material). */
const A_MONITOREO_REPARTO = serializarDireccion({ modulo: "monitoreo", modo: "aulas", seccion: "control", pestana: "distribucion" });

export function PlantillasDelEquipo() {
  const [entrega, setEntrega] = useState<EntregaDeAulas | null>(null);
  const [error, setError] = useState("");
  // La espera y el archivo van en el contenedor del kit (ADR 0133): el botón sólo se deshabilita.
  const gen = useGeneracion({ titulo: "Plantilla del equipo", modulo: MODULO_MATERIAL, formato: "xlsx" });
  const enCurso = gen.estado.fase === "en_curso";

  useEffect(() => {
    let vivo = true;
    apiMaterialAulasEntrega()
      .then((e) => { if (vivo) setEntrega(e); })
      .catch((e: unknown) => { if (vivo) setError(mensajeDeError(e, "No se pudo leer la entrega.")); });
    return () => { vivo = false; };
  }, []);

  const generar = (p: (typeof PIEZAS)[number]) => {
    void gen.ejecutar(() => apiMaterialAulasPlantilla(p.pieza), { titulo: p.titulo, articulo: p.articulo });
  };

  const entregada = Boolean(entrega?.entregada);
  // La plantilla que se ve abajo. Sin elegir: la primera que ya puede salir.
  const [vista, setVista] = useState<PiezaDelEquipo | null>(null);
  const disponibles = PIEZAS.filter((p) => !(p.requiereEntrega && !entregada));
  const enVista = entrega === null ? null : PIEZAS.find((p) => p.pieza === vista && disponibles.includes(p)) ?? disponibles[0] ?? null;
  return (
    // Pasada de diseño (2 nov 2026): cada planilla es una tarjeta de salida, como los formatos de Paquetes,
    // y las dos partes de la pestaña viven en un Panel con su línea.
    <div className="rec-equipo-tarjetas" data-qa-geometry-group="material-campo/entrega/plantillas" data-qa-geometry-contract="intrinsic">
      <Panel
        data-qa-geometry-member
        aria-label="Plantillas del equipo"
        hint="En blanco y con las aulas de la entrega ya puestas. Campo las llena. La lectura y el seguimiento siguen en Monitoreo."
      >
        <FormatosDeSalida>
          {PIEZAS.map((p) => {
            // Mientras se lee la entrega no se sabe si está hecha: los botones esperan, pero el aviso de "sale después" no se pinta.
            const bloqueada = entrega !== null && p.requiereEntrega && !entregada;
            return (
              <FormatoDeSalida
                key={p.pieza}
                principal={enVista?.pieza === p.pieza}
                icono={<FileSpreadsheet size={16} />}
                titulo={p.titulo}
                descripcion={bloqueada ? `${p.llena}. Sale después de entregar el material a Monitoreo.` : `${p.llena}.`}
              >
                <PulsoButton
                  size="sm"
                  variant="ghost"
                  disabled={bloqueada || entrega === null}
                  aria-pressed={enVista?.pieza === p.pieza}
                  onClick={() => setVista(p.pieza)}
                >
                  <Eye size={14} aria-hidden /> Vista previa
                </PulsoButton>
                <PulsoButton size="sm" variant="secondary" disabled={bloqueada || enCurso || entrega === null} onClick={() => generar(p)}>
                  <Download size={14} aria-hidden /> Excel
                </PulsoButton>
              </FormatoDeSalida>
            );
          })}
        </FormatosDeSalida>
        <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
        <p className="rec-equipo-nota">
          La asignación inicial es con la que campo empieza. El reparto de cada día sobre la agenda lo rehace Monitoreo, en{" "}
          <Link to={A_MONITOREO_REPARTO}>Control › Distribución</Link>.
        </p>
        {entrega?.entregada && (entrega.desactualizada || !entrega.vigente) ? (
          <p className="rec-equipo-error" role="status">
            {entrega.desactualizada
              ? "El plan cambió desde la entrega: prepara y entrega otra vez para que Monitoreo la traiga."
              : "El despliegue cambió desde la entrega: vuelve a entregar."}
          </p>
        ) : null}
        {error ? <p className="rec-equipo-error" role="alert">{error}</p> : null}
      </Panel>
      {enVista ? (
        <Panel data-qa-geometry-member title={`Vista previa: ${enVista.titulo}`}>
          <VistaDePlantilla pieza={enVista.pieza} version={entrega?.sello ?? ""} />
        </Panel>
      ) : null}
    </div>
  );
}
