// La cabecera visible de cada pestaña de Seguimiento: el título con `TabHeading`
// (el rail es de íconos) y una fila de cifras en tarjeta que dice, antes de hacer
// nada, dónde está el estudio. Mismo patrón que Aulas > Accesos.
//
// Contrato de Superficie: `.../<pestaña>/cifras` (equal), cuatro tarjetas pares.

import { AvisoDeConexiones, useConexiones } from "./piezas";
import { necesitaSurveyMonkey } from "./modeloSeguimiento";
import type { ReactNode } from "react";

import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { TabHeading } from "../../../components/TabHeading";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { LucideIcon } from "../../../vendor/lucide-react";
import { conteoConPct, fechaHoraLegible } from "./modeloSeguimiento";
import { cifrasDeFlujo, cifrasDeRecordatorios } from "./modeloMedicion";
import { cifrasDeCorreoPersonal, cifrasDeHorarios, cifrasDeRespondieron } from "./modeloTablero";
import type { PestanaDeSeguimiento } from "./navegacionSeguimiento";
import { useSeguimientoStore } from "./store";
import { useMedicionStore } from "./storeMedicion";

const SIN_LEER = "Sin leer";

function Texto({ children }: { children: ReactNode }) {
  return <span className="rec-seg-cifra-texto">{children}</span>;
}

export function CabeceraDeSeguimiento({ pestana, titulo, icono }: {
  pestana: PestanaDeSeguimiento;
  titulo: string;
  icono: LucideIcon;
}) {
  const estado = useSeguimientoStore((s) => s.estado);
  const medicion = useMedicionStore((s) => s.estado);
  const resultadosMedicion = useMedicionStore((s) => s.resultados);

  const conexiones = useConexiones();
  // Sin Mailchimp las cifras saldrían todas "Sin leer": no se pintan hasta conectar (auditoría M13).
  const sinMailchimp = conexiones.leidas && !conexiones.mailchimp;
  // Sin campañas de correo el primer paso es crearlas: la pestaña muestra ese vacío solo, sin el aviso de conexión
  // encima (pasada 3 de la auditoría: aviso ámbar y vacío juntos).
  const sinCampanas = Boolean(estado) && !estado?.campanas.length;
  const necesita: ("mailchimp" | "surveymonkey")[] = pestana === "respondieron" && estado && necesitaSurveyMonkey(estado.campanas)
    ? ["mailchimp", "surveymonkey"] : ["mailchimp"];

  let cifras: CifraEnTarjeta[] = [];
  if (estado && pestana === "respondieron") {
    const c = cifrasDeRespondieron(estado.campanas);
    cifras = [
      { id: "enlace", rotulo: "Personas con enlace", valor: formatoConteo(c.conEnlace), de: c.personas, nota: "de los contactos efectivos" },
      c.respondieron === null
        ? { id: "respondieron", rotulo: "Respondieron", valor: <Texto>{SIN_LEER}</Texto>, nota: "todavía no se lee ninguna campaña" }
        : {
          id: "respondieron", rotulo: "Respondieron", valor: formatoConteo(c.respondieron), de: c.baseLeida,
          avance: { valor: c.respondieron, total: c.baseLeida, etiqueta: "Respondieron" },
          nota: c.leidas < c.campanas ? `con enlace, en ${formatoConteo(c.leidas)} de ${formatoConteo(c.campanas)} campañas leídas` : "con enlace",
        },
      { id: "a-medias", rotulo: "A medias", valor: c.aMedias === null ? <Texto>{SIN_LEER}</Texto> : formatoConteo(c.aMedias), nota: "siguen recibiendo recordatorios" },
      { id: "lectura", rotulo: "Última lectura", valor: <Texto>{c.ultimaLectura ? fechaHoraLegible(c.ultimaLectura) : "Todavía no"}</Texto> },
    ];
  }
  if (pestana === "flujo") {
    const f = medicion ? cifrasDeFlujo(medicion) : null;
    cifras = [
      f && f.catalogo
        ? { id: "leidas", rotulo: "Campañas leídas", valor: formatoConteo(f.leidas), de: f.catalogo, ...(f.porLeer ? { tono: "aviso" as const, nota: `falta leer ${formatoConteo(f.porLeer)} de la medición` } : {}) }
        : { id: "leidas", rotulo: "Campañas leídas", valor: <Texto>{SIN_LEER}</Texto> },
      { id: "completas", rotulo: "Encuestas completas", valor: f && f.leidoEn ? formatoConteo(f.completas) : <Texto>{SIN_LEER}</Texto> },
      { id: "series", rotulo: "Series", valor: f ? formatoConteo(f.series) : <Texto>{SIN_LEER}</Texto> },
      { id: "lectura", rotulo: "Última lectura", valor: <Texto>{f?.leidoEn ? fechaHoraLegible(f.leidoEn) : "Todavía no"}</Texto> },
    ];
  }
  if (estado && pestana === "horarios") {
    // Los recordatorios comparados y el resultado salen de la medición de envíos (la misma lectura del paso 6).
    const r = cifrasDeRecordatorios(resultadosMedicion);
    const c = { ...cifrasDeHorarios(estado, null), comparados: r.comparados };
    // Sin asignación en la app, la importada (hecha fuera de la app) es la que vale.
    const importadas = estado.horario.sorteado_en ? 0 : medicion?.resumen.personas_en_prueba ?? 0;
    cifras = [
      estado.horario.sorteado_en
        ? { id: "personas", rotulo: "Personas en la prueba", valor: formatoConteo(c.personas) }
        : importadas
          ? { id: "personas", rotulo: "Personas en la prueba", valor: formatoConteo(importadas), nota: "asignación importada" }
          : { id: "personas", rotulo: "Personas en la prueba", valor: <Texto>Sin asignar</Texto> },
      c.comparados === null
        ? { id: "comparados", rotulo: "Recordatorios comparados", valor: <Texto>Sin resultados</Texto>, nota: `${formatoConteo(c.recordatorios)} en el plan` }
        : { id: "comparados", rotulo: "Recordatorios comparados", valor: formatoConteo(c.comparados), de: r.total },
      {
        id: "borradores", rotulo: "Borradores creados", valor: formatoConteo(c.borradores), de: c.conHora,
        ...(c.conHora ? { avance: { valor: c.borradores, total: c.conHora, etiqueta: "Borradores creados" } } : { nota: "el plan todavía no tiene horas" }),
      },
      {
        // Como en el informe PDF: cuántos recordatorios tienen p ajustado por Holm menor que 0.05.
        id: "ajuste", rotulo: "Con p ajustado menor que 0.05",
        ...(r.conAjuste == null
          ? { valor: <Texto>Sin resultados</Texto> }
          : { valor: formatoConteo(r.conAjuste), de: r.comparados ?? 0, nota: "a 24 horas, ajuste de Holm" }),
      },
    ];
  }
  if (estado && pestana === "correo-personal") {
    const enApp = cifrasDeCorreoPersonal(estado.campanas);
    const r = medicion?.resumen;
    // Sin asignación en la app, los brazos de la asignación importada.
    const importada = enApp.personal + enApp.control === 0 && r ? r.brazo_personal + r.brazo_control : 0;
    const c = importada && r ? { ...enApp, personal: r.brazo_personal, control: r.brazo_control } : enApp;
    const asignados = c.personal + c.control;
    cifras = [
      {
        id: "personal", rotulo: "Correo personal", valor: asignados ? conteoConPct(c.personal, asignados) : <Texto>Sin asignar</Texto>,
        ...(importada ? { nota: "asignación importada" } : {}),
      },
      { id: "control", rotulo: "Control", valor: asignados ? conteoConPct(c.control, asignados) : <Texto>Sin asignar</Texto> },
      {
        // La carga es de la app: se mide contra lo asignado en la app, no contra lo importado.
        id: "cargados", rotulo: "Cargados en Mailchimp", valor: formatoConteo(enApp.cargados), de: enApp.personal,
        ...(enApp.personal ? { avance: { valor: enApp.cargados, total: enApp.personal, etiqueta: "Cargados en Mailchimp" } } : {}),
      },
      {
        id: "rechazados", rotulo: "Rechazados", valor: formatoConteo(c.rechazados),
        ...(c.rechazados ? { tono: "aviso" as const, nota: "no se reintentan" } : {}),
      },
    ];
  }

  return (
    <>
      <TabHeading eyebrow="Seguimiento" titulo={titulo} icono={icono} />
      {cifras.length && !sinMailchimp ? <CifrasEnTarjeta cifras={cifras} grupo={`material-campo/correo/seguimiento/${pestana}/cifras`} /> : null}
      {/* El aviso de conexiones, una vez y en el mismo sitio en todas las pestañas; Flujo lo pinta como su vacío. */}
      {pestana === "flujo" || sinCampanas ? null : <AvisoDeConexiones necesita={necesita} />}
    </>
  );
}
