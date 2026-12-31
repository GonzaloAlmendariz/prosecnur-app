// Territorial › Salida a campo › Paquetes: el material impreso de cada encuestador (ADR 0170). Una fila por persona con
// lo que lleva según el Plan de campo, si su material ya se generó y si cambió después. Se genera un PDF por persona,
// en el orden en que se entrega: relación para firmar, carta y las hojas de cada UMP.
//
// Contrato de Superficie: el panel es miembro del grupo de la pestaña (C1) y contiene su carga, su vacío y su error
// (C3); la tabla es dueña de su scroll con tope (C4).

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { apiGenerarMaterialPorEncuestador, apiMaterialPorEncuestador, type MaterialPorEncuestador as Reparto, type OpcionesPorEncuestador, type PersonaConMaterial } from "../../../api/materialPorEncuestador";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { mensajeDeError } from "../../../components/errorPresentation";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { CasillaDeSeleccion } from "../../../components/seleccion/CasillaDeSeleccion";
import { useSeleccionDeFilas } from "../../../components/seleccion/useSeleccionDeFilas";
import { fechaConHora } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ContactRound, Printer } from "../../../vendor/lucide-react";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { MODULO_MATERIAL, causaConPista } from "../entregas/modeloEntrega";
import { PIEZAS_POR_ENVIO, causaDelCambio, conAsignacion, conCambios, rotuloDeGenerar } from "./modeloPorEncuestador";
import "./porEncuestador.css";

const CARAS = [[false, "Una cara"], [true, "Doble cara"]] as const;

function EstadoDelMaterial({ persona }: { persona: PersonaConMaterial }) {
  if (persona.estado === "sin_generar") return <span className="rec-terr-material-estado">No</span>;
  if (persona.estado === "al_dia") return <span className="rec-terr-material-estado" data-estado="al_dia">{fechaConHora(persona.generado_en)}</span>;
  return <span className="rec-terr-material-estado" data-estado="cambio" title={[persona.entran.length ? `Entran ${persona.entran.join(", ")}` : "", persona.salen.length ? `Salen ${persona.salen.join(", ")}` : ""].filter(Boolean).join(". ") || undefined}>{causaDelCambio(persona)}</span>;
}

type Props = {
  campaignId: string;
  /** Plan de campo, donde se asigna cada UMP o zona. */
  hrefPlan: string;
  /** La muestra cambió en Hojas de ruta: no se imprime hasta reenviarla. */
  bloqueada: boolean;
  /** Las cifras de la pestaña leen el mismo reparto. */
  onReparto?: (reparto: Reparto | null) => void;
};

export function MaterialPorEncuestador({ campaignId, hrefPlan, bloqueada, onReparto }: Props) {
  const [reparto, setReparto] = useState<Reparto | null>(null);
  const [error, setError] = useState("");
  const [opciones, setOpciones] = useState<OpcionesPorEncuestador | null>(null);
  const gen = useGeneracion({ titulo: "Material por encuestador", modulo: MODULO_MATERIAL, articulo: "el", describirError: causaConPista });
  const generando = gen.estado.fase === "en_curso";

  const leer = useCallback(async () => {
    setError("");
    try {
      const r = await apiMaterialPorEncuestador(campaignId);
      setReparto(r);
      setOpciones((o) => o ?? r.opciones);
      onReparto?.(r);
    } catch (e: unknown) {
      setError(mensajeDeError(e, "No se pudo leer el reparto por encuestador."));
    }
  }, [campaignId, onReparto]);
  useEffect(() => { void leer(); }, [leer]);

  const personas = useMemo(() => reparto?.personas ?? [], [reparto]);
  const imprimibles = useMemo(() => conAsignacion(personas), [personas]);
  const seleccion = useSeleccionDeFilas(useMemo(() => imprimibles.map((p) => p.codigo), [imprimibles]));
  const cuotas = reparto?.kind === "cuotas";
  // La pestaña donde se asigna tiene otro nombre en un envío por cuotas.
  const plan = cuotas ? "Encuestador por zona" : "Plan de campo";
  const cambios = conCambios(personas, seleccion.elegidas);
  const sinGenerar = imprimibles.filter((p) => p.estado === "sin_generar");
  const piezas = opciones?.piezas ?? [];

  const columnas: PulsoTableColumna<PersonaConMaterial>[] = [
    {
      id: "elegir", encabezado: "Elegir", ancho: 48,
      cabecera: <CasillaDeSeleccion seleccion={seleccion} nombre="Elegir a todas las personas" />,
      celda: (p) => (p.titulares + p.reemplazos ? <CasillaDeSeleccion seleccion={seleccion} clave={p.codigo} nombre={`Elegir a ${p.nombre || p.codigo}`} /> : null),
    },
    { id: "codigo", encabezado: "Código", ancho: 72, celda: (p) => p.codigo, valor: (p) => p.codigo },
    { id: "nombre", encabezado: "Encuestador", ancho: 164, celda: (p) => <strong>{p.nombre || "Sin nombre en el equipo"}</strong>, valor: (p) => p.nombre || p.codigo },
    { id: "titulares", encabezado: cuotas ? "Fichas o zonas" : "UMP titulares", ancho: 106, tipo: "cifra", celda: (p) => formatoConteo(p.titulares), valor: (p) => p.titulares },
    ...(cuotas ? [] : [{ id: "reemplazos", encabezado: "Reemplazos", ancho: 92, tipo: "cifra", celda: (p: PersonaConMaterial) => formatoConteo(p.reemplazos), valor: (p: PersonaConMaterial) => p.reemplazos } as const]),
    { id: "encuestas", encabezado: "Encuestas", ancho: 82, tipo: "cifra", celda: (p) => formatoConteo(p.encuestas), valor: (p) => p.encuestas },
    { id: "distritos", encabezado: cuotas ? "Distritos o zonas" : "Distritos", ancho: 150, celda: (p) => p.distritos.map(nombreDistrito).join(", "), valor: (p) => p.distritos.map(nombreDistrito).join(", ") },
    { id: "estado", encabezado: "Material generado", ancho: 156, celda: (p) => <EstadoDelMaterial persona={p} />, valor: (p) => (p.estado === "cambio" ? causaDelCambio(p) : p.estado === "al_dia" ? "Generado" : "Sin generar") },
  ];

  const generar = (codigos: readonly string[], soloCambios = false) => {
    if (!opciones) return;
    const una = codigos.length === 1 ? personas.find((p) => p.codigo === codigos[0]) : null;
    void gen
      .ejecutar(() => apiGenerarMaterialPorEncuestador(campaignId, codigos, opciones, soloCambios), {
        titulo: una ? `${soloCambios ? "Cambios" : "Material"} de ${una.nombre || una.codigo}` : "Material por encuestador",
        formato: codigos.length === 1 || (!codigos.length && imprimibles.length === 1) ? "pdf" : "zip",
      })
      .then((r) => { if (r.ok) void leer(); });
  };

  return (
    <Panel
      data-qa-geometry-member
      aria-label="Material por encuestador"
      title={<><ContactRound size={16} aria-hidden /> Material por encuestador</>}
      hint={`Un PDF por persona con lo que tiene asignado en ${plan}.`}
    >
      {error ? (
        <div className="rec-terr-fila">
          <p className="rec-terr-error" role="alert">{error}</p>
          <PulsoButton variant="secondary" size="sm" onClick={() => { void leer(); }}>Volver a leer</PulsoButton>
        </div>
      ) : null}
      {!reparto && !error ? <CargaDeBloque label="Leyendo el reparto por encuestador" /> : null}
      {reparto && !personas.length ? (
        <EstadoVacio
          tamano="compacto"
          icono={<ContactRound size={18} />}
          titulo={reparto.equipo ? `Nadie tiene ${cuotas ? "unidades" : "UMP"} asignadas` : "Sin equipo de campo"}
          descripcion={reparto.equipo ? `El material se arma con la asignación de ${plan}.` : `El equipo se registra en Monitoreo y se asigna en ${plan}.`}
          accion={<Link className="rec-terr-enlace" to={hrefPlan}>Ir a {plan}</Link>}
        />
      ) : null}
      {reparto && personas.length ? (
        <>
          {reparto.sin_encuestador ? (
            <p className="rec-terr-aviso" role="status">
              {formatoConteo(reparto.sin_encuestador)} de {formatoConteo(reparto.titulares)} {cuotas ? "unidades" : "UMP titulares"} sin encuestador: no salen en ningún PDF. <Link to={hrefPlan}>Asignar en {plan}</Link>
            </p>
          ) : null}
          <PulsoTable columnas={columnas} filas={personas} idDeFila={(p) => p.codigo} ariaLabel="Material por encuestador" densidad="compacta" altoMaximo={460} />
          <div className="rec-terr-material-opciones" data-qa-geometry-group="material-campo/territorial/por-encuestador/contenido" data-qa-geometry-contract="intrinsic">
            <fieldset disabled={generando}>
              <legend>Contenido de cada PDF</legend>
              <div className="rec-terr-material-piezas">
                {PIEZAS_POR_ENVIO[reparto.kind].map(([id, rotulo]) => (
                  <PulsoSwitch
                    key={id}
                    size="sm"
                    label={rotulo}
                    checked={piezas.includes(id)}
                    disabled={generando}
                    onCheckedChange={(v) => setOpciones((o) => (o ? { ...o, piezas: v ? [...o.piezas, id] : o.piezas.filter((p) => p !== id) } : o))}
                  />
                ))}
              </div>
            </fieldset>
            <div className="rec-terr-material-impresion">
              {cuotas ? null : (
                <PulsoSwitch size="sm" label="Con las UMP de reemplazo" checked={opciones?.con_reemplazos ?? true} disabled={generando} onCheckedChange={(v) => setOpciones((o) => (o ? { ...o, con_reemplazos: v } : o))} />
              )}
              <span className="rec-terr-material-rotulo" aria-hidden>Impresión</span>
              <GlidingRadioGroup
                value={opciones?.doble_cara ?? true}
                options={CARAS}
                getOptionValue={(o) => o[0]}
                onValueChange={(v) => setOpciones((o) => (o ? { ...o, doble_cara: v } : o))}
                className="rec-terr-opciones"
                aria-label="Caras de impresión"
                getOptionProps={() => ({ disabled: generando })}
              >
                {(o) => <span>{o[1]}</span>}
              </GlidingRadioGroup>
            </div>
          </div>
          <div className="rec-terr-fila rec-terr-material-acciones">
            <PulsoButton variant="primary" disabled={bloqueada || generando || !piezas.length || !imprimibles.length} onClick={() => generar(seleccion.elegidas)}>
              <Printer size={14} aria-hidden /> {rotuloDeGenerar(seleccion.elegidas.length, imprimibles.length)}
            </PulsoButton>
            {cambios.length ? (
              <PulsoButton variant="secondary" disabled={bloqueada || generando || !piezas.length} onClick={() => generar(cambios, true)}>
                Solo los cambios de {cambios.length === 1 ? "1 persona" : `${formatoConteo(cambios.length)} personas`}
              </PulsoButton>
            ) : null}
            {!seleccion.elegidas.length && sinGenerar.length && sinGenerar.length < imprimibles.length ? (
              <PulsoButton variant="secondary" disabled={bloqueada || generando || !piezas.length} onClick={() => generar(sinGenerar.map((p) => p.codigo))}>
                Solo {sinGenerar.length === 1 ? "1 persona" : `las ${formatoConteo(sinGenerar.length)} personas`} sin material
              </PulsoButton>
            ) : null}
            {!piezas.length ? <span className="rec-terr-nota">Falta elegir un documento</span> : null}
          </div>
          <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
        </>
      ) : null}
    </Panel>
  );
}
