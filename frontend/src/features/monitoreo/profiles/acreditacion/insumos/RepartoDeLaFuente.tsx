import { useEffect, useState } from "react";
import { Check, Loader2, Split } from "../../../../../vendor/lucide-react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { pedirConfirmacion } from "../../../../../components/ConfirmarAccion";
import { enumerar } from "../../../../../lib/enumerar";
import { apiMonitoreoSource, type MonitoreoState } from "../../../../../api/client";
import { postMonitoreoCuotaProponer, type MonitoreoCuotaVariable } from "../../../../../api/monitoreoCuotas";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { sourcePayloadFromExisting } from "../../telefonico/fuentes/payloadDeFuente";
import { fmt, normalizeSourceMatch } from "../formato";
import type { FuenteDelMaestro } from "./fuentesModelo";
import "./repartoDeLaFuente.css";

/** Clave de un valor como la compara el motor (`.monitoreo_text_key`): sin mayúsculas ni tildes. */
export function claveDeValor(valor: string): string {
  return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** El mapa guardado de la fuente (R lo serializa `[]` cuando está vacío; sus claves vuelven normalizadas). */
export function mapaGuardado(fuente: FuenteDelMaestro["fuente"]): Record<string, string> {
  const crudo = fuente.actor_map;
  if (!crudo || Array.isArray(crudo) || typeof crudo !== "object") return {};
  return Object.fromEntries(Object.entries(crudo).map(([valor, publico]) => [claveDeValor(valor), String(publico ?? "")]).filter(([, publico]) => publico));
}

type Valor = { valor: string; personas: number | null };

/**
 * Cuántas personas pasan al público nuevo y cuántas quedan, o `conConteo: false`
 * cuando no se pueden contar. Del público nuevo solo se conoce el total, no lo
 * que aporta cada valor ya repartido: las cifras valen mientras el reparto
 * guardado siga entero, en la misma columna y hacia el mismo público. Si se
 * suelta un valor ya repartido o se cambia la columna, vuelven personas que no
 * se pueden contar y se omiten las cifras.
 */
export function cifrasDelReparto({ guardado, columna, columnaGuardada, elegidos, nombre, valoresElegidos, filasDelPadron, personasPorPublico }: {
  guardado: Record<string, string>;
  columna: string;
  columnaGuardada: string;
  elegidos: readonly string[];
  nombre: string;
  valoresElegidos: readonly Valor[];
  filasDelPadron: number | null | undefined;
  personasPorPublico?: ReadonlyMap<string, number> | null;
}): { pasan: number; quedan: number | null; conConteo: boolean } {
  const claves = Object.keys(guardado);
  const repartido = claves.length > 0;
  const repartoEntero = columna === columnaGuardada
    && claves.every((clave) => elegidos.includes(clave))
    && normalizeSourceMatch(nombre) === normalizeSourceMatch(Object.values(guardado)[0] ?? "");
  const delNuevo = personasPorPublico?.get(normalizeSourceMatch(nombre)) ?? null;
  const conConteo = !repartido || (repartoEntero && delNuevo != null);
  const nuevosQuePasan = valoresElegidos.reduce((suma, item) => suma + (item.personas ?? 0), 0);
  const pasan = nuevosQuePasan + (repartido ? delNuevo ?? 0 : 0);
  const quedan = filasDelPadron != null && conConteo ? Math.max(0, filasDelPadron - nuevosQuePasan) : null;
  return { pasan, quedan, conConteo };
}

/**
 * Insumos › Fuentes: repartir un padrón entre dos públicos (Gonzalo, 30/10:
 * «CENTRUM y Campus son dos perfiles separados a pesar de que pertenecen a una
 * misma base»), y en una encuesta, que cada respuesta tome el público de su fila
 * en el padrón. Los dos se guardan en la fuente (`actor_var` + `actor_map`,
 * `actor_por_padron`) y se aplican al actualizar el corte.
 */
export function RepartoDeLaFuente({
  elegida,
  variables,
  personasPorPublico = null,
  onStateChange,
}: {
  elegida: FuenteDelMaestro;
  /** Variables del padrón de este público (las de Cuotas), para elegir la columna. */
  variables: readonly MonitoreoCuotaVariable[];
  /** Personas del padrón de cada público (clave normalizada), para contar lo que ya se repartió. */
  personasPorPublico?: ReadonlyMap<string, number> | null;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const { fuente } = elegida;
  const guardado = mapaGuardado(fuente);
  const [columna, setColumna] = useState(fuente.actor_var ?? "");
  const [publicoNuevo, setPublicoNuevo] = useState(Object.values(guardado)[0] ?? "");
  const [elegidos, setElegidos] = useState<string[]>(Object.keys(guardado));
  const [valores, setValores] = useState<Valor[] | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tono: "info" | "error"; texto: string } | null>(null);

  // Los valores de la columna, con sus personas, salen del mismo cálculo de Cuotas.
  useEffect(() => {
    if (elegida.papel !== "padron" || !columna) { setValores(null); return; }
    let vivo = true;
    setLeyendo(true);
    postMonitoreoCuotaProponer({ actor: elegida.publico, variable: columna })
      // «Sin dato» es el rótulo de Cuotas para la celda vacía: no es un valor de la
      // columna y el mapa nunca casaría con él (las vacías ya quedan en el público de la fuente).
      .then((propuesta) => { if (vivo) setValores(propuesta.categorias.filter((item) => claveDeValor(item.categoria) !== "sin dato").map((item) => ({ valor: item.categoria, personas: item.universo }))); })
      .catch(() => { if (vivo) setValores([]); })
      .finally(() => { if (vivo) setLeyendo(false); });
    return () => { vivo = false; };
  }, [columna, elegida.papel, elegida.publico]);

  async function guardar(cambio: Parameters<typeof sourcePayloadFromExisting>[1], texto: string) {
    setGuardando(true);
    setMensaje(null);
    try {
      const result = await apiMonitoreoSource(sourcePayloadFromExisting(fuente, cambio));
      onStateChange?.(result.state);
      setMensaje({ tono: "info", texto });
    } catch (e) {
      setMensaje({ tono: "error", texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  if (elegida.papel === "respuestas") {
    return (
      <section className="acr-rp" aria-label="Público de cada respuesta">
        <span className="acr-av-antetitulo">Público de cada respuesta</span>
        <PulsoSwitch
          checked={Boolean(fuente.actor_por_padron)}
          disabled={guardando}
          onCheckedChange={(siguiente) => {
            void (async () => {
              const confirmada = await pedirConfirmacion(siguiente
                ? {
                  titulo: "Tomar el público del padrón",
                  causa: `Al actualizar el corte, cada respuesta de ${elegida.nombre} contará en el público de la persona con que cruza en el padrón, no en ${elegida.publico}. Cambian las efectivas y el avance de cada público. Se puede deshacer apagando el interruptor.`,
                  accion: "Tomar el público del padrón",
                  tono: "modulo",
                }
                : {
                  titulo: "Volver al público de la encuesta",
                  causa: `Al actualizar el corte, todas las respuestas de ${elegida.nombre} vuelven a contar en ${elegida.publico}. Cambian las efectivas y el avance de cada público.`,
                  accion: "Volver al público de la encuesta",
                  tono: "aviso",
                  icono: "descartar",
                });
              if (!confirmada) return;
              await guardar({ actor_por_padron: siguiente }, "Guardado. Se aplica al actualizar el corte.");
            })();
          }}
          label="Sale de su fila en el padrón"
          description="Para una encuesta que responden dos públicos de un mismo padrón: cada respuesta cuenta en el público de la persona con que cruza."
        />
        {mensaje ? <p className={`acr-rp-mensaje${mensaje.tono === "error" ? " is-error" : ""}`} role="status">{mensaje.texto}</p> : null}
      </section>
    );
  }
  if (elegida.papel !== "padron") return null;

  const conCategorias = variables.filter((item) => item.categorias != null && item.categorias >= 2 && item.categorias <= 150);
  const nombre = publicoNuevo.trim();
  const nombreValido = nombre.length > 0 && nombre.toLocaleLowerCase("es") !== elegida.publico.trim().toLocaleLowerCase("es");
  const puedeGuardar = Boolean(columna) && nombreValido && elegidos.length > 0 && !guardando;
  const repartido = Object.keys(guardado).length > 0;
  const publicoRepartido = Object.values(guardado)[0] ?? "";

  // Con el reparto aplicado, los valores que ya pasaron no vuelven en el padrón de
  // este público: se suman desde lo guardado para que se vean elegidos.
  const enPantalla: Valor[] = [
    ...(valores ?? []),
    ...(columna === (fuente.actor_var ?? "") ? Object.keys(guardado) : [])
      .filter((clave) => !(valores ?? []).some((item) => claveDeValor(item.valor) === clave))
      .map((clave) => ({ valor: clave, personas: null })),
  ];

  // Lo que pasa, en cifras: las personas de los valores elegidos y las que quedan.
  // Los valores ya repartidos no están en el padrón de este público: sus personas
  // son las del padrón del público nuevo, y la cifra del padrón ya no las incluye.
  const valoresElegidos = enPantalla.filter((item) => elegidos.includes(claveDeValor(item.valor)));
  const { pasan, quedan, conConteo } = cifrasDelReparto({
    guardado,
    columna,
    columnaGuardada: fuente.actor_var ?? "",
    elegidos,
    nombre,
    valoresElegidos,
    filasDelPadron: elegida.filas,
    personasPorPublico,
  });
  const nombresElegidos = enumerar(valoresElegidos.map((item) => item.valor));
  const resumen = !columna
    ? `Elige la columna que separa a los dos públicos. Lo que elijas pasa al público nuevo y el resto queda en ${elegida.publico}.`
    : !valoresElegidos.length
      ? `Elige los valores de ${columna} que pasan al público nuevo. El resto queda en ${elegida.publico}.`
      : `${conConteo ? `${fmt(pasan)} ${pasan === 1 ? "persona" : "personas"} (${nombresElegidos})` : nombresElegidos} ${conConteo && pasan === 1 ? "pasa" : "pasan"} a ${nombreValido ? nombre : "el público nuevo"}${quedan != null ? ` y ${fmt(quedan)} ${quedan === 1 ? "queda" : "quedan"} en ${elegida.publico}` : `; el resto queda en ${elegida.publico}`}.`;

  async function repartir() {
    const confirmada = await pedirConfirmacion({
      titulo: `Repartir el padrón de ${elegida.publico}`,
      causa: `${resumen.replace(/\.$/, "")} al actualizar el corte. Cambia el padrón de los dos públicos y con él su denominador de avance, sus cuotas y la meta que se calcula con su cobertura. Se puede deshacer con "Quitar el reparto".`,
      accion: "Repartir el padrón",
      tono: "modulo",
    });
    if (!confirmada) return;
    await guardar(
      { actor_var: columna, actor_map: Object.fromEntries(elegidos.map((valor) => [valor, nombre])) },
      "Reparto guardado. Se aplica al actualizar el corte.",
    );
  }

  async function quitarReparto() {
    const confirmada = await pedirConfirmacion({
      titulo: "Quitar el reparto",
      causa: `Al actualizar el corte, las personas que hoy cuentan en ${publicoRepartido || "el público nuevo"} vuelven a ${elegida.publico}. Cambian el padrón, el denominador de avance, las cuotas y la meta de los dos públicos.`,
      accion: "Quitar el reparto",
      icono: "descartar",
    });
    if (!confirmada) return;
    await guardar({ actor_var: "", actor_map: {} }, `Reparto quitado. El padrón vuelve a ser solo de ${elegida.publico} al actualizar el corte.`);
  }

  return (
    <section className="acr-rp" aria-label="Repartir el padrón entre públicos">
      <span className="acr-av-antetitulo">Repartir el padrón entre públicos</span>
      <div className="acr-rp-campos">
        <label className="acr-rp-campo">
          <span>Columna</span>
          <PulsoSelect
            value={columna || undefined}
            onValueChange={(valor) => { setColumna(valor); setElegidos([]); setMensaje(null); }}
            options={conCategorias.map((item) => ({ value: item.variable, label: item.variable }))}
            placeholder="Elige la columna"
            ariaLabel="Columna que reparte el padrón"
            size="sm"
          />
        </label>
        <label className="acr-rp-campo">
          <span>Público nuevo</span>
          <PulsoInput value={publicoNuevo} onChange={(event) => { setPublicoNuevo(event.currentTarget.value); setMensaje(null); }} placeholder="Nombre del público" aria-label="Nombre del público nuevo" size="sm" />
        </label>
      </div>
      {columna ? (
        leyendo ? <p className="acr-rp-ayuda" role="status"><Loader2 size={13} className="pulso-spin" aria-hidden="true" /> Leyendo los valores de {columna}.</p> : (
          <div className="acr-rp-campo">
            <span>Valores que pasan al público nuevo</span>
            <div className="acr-rp-valores" role="group" aria-label={`Valores de ${columna} que pasan al público nuevo`}>
              {enPantalla.map((item) => {
                // Lo elegido se guarda por su clave: el motor la devuelve normalizada ("centrum").
                const clave = claveDeValor(item.valor);
                const activo = elegidos.includes(clave);
                return (
                  <button key={item.valor} type="button" className={`acr-rp-valor${activo ? " is-activo" : ""}`} aria-pressed={activo} onClick={() => { setMensaje(null); setElegidos((previo) => (activo ? previo.filter((valor) => valor !== clave) : [...previo, clave])); }}>
                    {activo ? <Check size={13} aria-hidden="true" /> : null}
                    <span>{item.valor}</span>
                    {item.personas == null ? null : <small className="acr-av-num">{fmt(item.personas)}</small>}
                  </button>
                );
              })}
            </div>
          </div>
        )
      ) : null}
      <p className="acr-rp-ayuda" aria-live="polite">{resumen}</p>
      <div className="acr-rp-pie">
        {mensaje ? <p className={`acr-rp-mensaje${mensaje.tono === "error" ? " is-error" : ""}`} role="status">{mensaje.texto}</p> : null}
        <div className="acr-rp-acciones">
          {repartido ? (
            <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => { void quitarReparto(); }}>
              Quitar el reparto
            </PulsoButton>
          ) : null}
          <PulsoButton variant="primary" size="sm" disabled={!puedeGuardar} onClick={() => { void repartir(); }}>
            {guardando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Split size={14} aria-hidden="true" />} Repartir el padrón
          </PulsoButton>
        </div>
      </div>
    </section>
  );
}
