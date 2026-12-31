// Unidades › Cursos-horario: `?panel=agregar-aulas`. Agrega aulas fuera de la muestra, una
// por una o pegando la lista que entrega el cliente (por ejemplo, las aulas de un ciclo).

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";

import { apiAgregarAulasFueraDeMuestra, type AulaFueraDeMuestra } from "../../../api/aulasFueraDeMuestra";
import type { CollectionStatePayload } from "../../../api/recopiladores";
import { mensajeDeError } from "../../../components/errorPresentation";
import { PistaDeCierre } from "../../../components/Dialog";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable } from "../../../components/PulsoTable";
import type { ControlPanel } from "../../../lib/navegacion/paneles";
import { Loader2, X } from "../../../vendor/lucide-react";
import { aulaLimpia, avisoTrasAgregar, COLUMNAS_DE_AULA, conteoDeAulas, leerListaDeAulas, type CampoDeAula } from "./fueraDeMuestra";
import "../campanas/campanas.css";
import "../correos/correosCampanas.css";
import "./fueraDeMuestra.css";

type Modo = "una" | "lista";
type FilaPrevia = { id: string; aula: AulaFueraDeMuestra };
const MODOS: ReadonlyArray<readonly [Modo, string]> = [["una", "Una aula"], ["lista", "Pegar una lista"]];

const CAMPOS_DEL_FORMULARIO: ReadonlyArray<{ campo: CampoDeAula; rotulo: string; ayuda?: string }> = [
  { campo: "codigo", rotulo: "Código", ayuda: "Va en el QR. Vacío, se asigna el siguiente libre (FM 1, FM 2)." },
  { campo: "curso", rotulo: "Curso" },
  { campo: "ciclo", rotulo: "Ciclo" },
  { campo: "facultad", rotulo: "Facultad" },
  { campo: "docente", rotulo: "Docente" },
  { campo: "horario", rotulo: "Horario" },
  { campo: "aula", rotulo: "Aula" },
];

type Props = {
  panel: ControlPanel;
  revision: number;
  /** El plan ya tiene accesos: las aulas nuevas reciben su enlace al agregarse. */
  conAccesos: boolean;
  onState: (payload: CollectionStatePayload) => void;
  onAviso: (texto: string) => void;
};

export function DialogoAgregarAulas({ panel, revision, conAccesos, onState, onAviso }: Props) {
  const ids = useId();
  const [modo, setModo] = useState<Modo>("una");
  const [aula, setAula] = useState<AulaFueraDeMuestra>({});
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!panel.abierto) return;
    setAula({});
    setTexto("");
    setError("");
  }, [panel.abierto]);

  const lista = useMemo(() => leerListaDeAulas(texto), [texto]);
  const porAgregar: AulaFueraDeMuestra[] = modo === "una"
    ? (Object.keys(aulaLimpia(aula)).length ? [aulaLimpia(aula)] : [])
    : lista.aulas;
  const problema = modo === "lista" && lista.repetidos.length
    ? `El código ${lista.repetidos[0]} está repetido en la lista.`
    : "";

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!porAgregar.length || problema || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      const out = await apiAgregarAulasFueraDeMuestra(revision, porAgregar);
      onState(out);
      // "Con su enlace" sólo si el despliegue quedó cubierto: con accesos a medias, se dice que faltan.
      const cubierto = conAccesos && out.state.deployment?.coverage?.units_missing_access === 0;
      onAviso(avisoTrasAgregar(out.agregadas ?? porAgregar.length, cubierto));
      panel.cerrar();
    } catch (cause) {
      setError(mensajeDeError(cause, "No se pudieron agregar las aulas."));
    } finally {
      setOcupado(false);
    }
  };

  const columnasLeidas = lista.columnas.map((c) => (c ? COLUMNAS_DE_AULA.find((x) => x.campo === c)?.rotulo ?? c : null));
  const camposVisibles = COLUMNAS_DE_AULA.filter((c) => lista.aulas.some((a) => a[c.campo]));

  return (
    <Dialog.Root open={panel.abierto} onOpenChange={(abierto) => { if (!abierto && !ocupado) panel.cerrar(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="rec-camp-velo" />
        <Dialog.Content className="rec-nueva rec-fm-dialogo" {...panel.props} data-audit-ready="true" aria-busy={ocupado} aria-describedby={`${ids}-desc`}>
          <header className="rec-nueva-cabeza">
            <span>
              <Dialog.Title className="rec-nueva-titulo">Agregar aulas fuera de la muestra</Dialog.Title>
              <Dialog.Description id={`${ids}-desc`} className="rec-nueva-desc">
                Reciben enlace y ficha con QR como las demás; en Monitoreo se cuentan aparte, sin entrar al avance del diseño.
              </Dialog.Description>
            </span>
            <Dialog.Close asChild>
              <PulsoButton variant="icon" size="sm" aria-label="Cerrar" disabled={ocupado}><X size={16} aria-hidden /></PulsoButton>
            </Dialog.Close>
          </header>
          <form id={`${ids}-form`} className="rec-nueva-cuerpo" onSubmit={(e) => { void guardar(e); }}>
            <GlidingRadioGroup
              value={modo}
              options={MODOS}
              getOptionValue={(o) => o[0]}
              onValueChange={setModo}
              className="rec-terr-opciones rec-fm-modos"
              aria-label="Cómo agregar"
            >
              {(o) => <span>{o[1]}</span>}
            </GlidingRadioGroup>
            {modo === "una" ? (
              <div className="rec-fm-campos">
                {CAMPOS_DEL_FORMULARIO.map(({ campo, rotulo, ayuda }) => (
                  <label key={campo} className={`rec-camp-campo rec-nueva-campo${campo === "curso" ? " rec-fm-ancho" : ""}`}>
                    <span>{rotulo}</span>
                    <input
                      autoFocus={campo === "codigo"}
                      value={aula[campo] ?? ""}
                      placeholder={campo === "codigo" ? "FM 1" : undefined}
                      aria-describedby={ayuda ? `${ids}-${campo}` : undefined}
                      onChange={(e) => setAula((a) => ({ ...a, [campo]: e.target.value }))}
                    />
                    {ayuda ? <small id={`${ids}-${campo}`} className="rec-fm-ayuda">{ayuda}</small> : null}
                  </label>
                ))}
              </div>
            ) : (
              <div className="rec-fm-lista">
                <label className="rec-camp-campo rec-nueva-campo">
                  <span>Lista de aulas</span>
                  <textarea
                    autoFocus
                    rows={7}
                    value={texto}
                    spellCheck={false}
                    placeholder={"Código\tCurso\tCiclo\tDocente\nACR 1\tContabilidad de costos\t5\tAna Pérez"}
                    aria-describedby={`${ids}-lista-ayuda`}
                    onChange={(e) => setTexto(e.target.value)}
                  />
                  <small id={`${ids}-lista-ayuda`} className="rec-fm-ayuda">
                    Copia las columnas desde Excel con su encabezado (Código, Curso, Ciclo, Facultad, Docente, Horario, Aula). Sin encabezado, una sola columna se lee como el curso.
                  </small>
                </label>
                {lista.aulas.length ? (
                  <div className="rec-fm-previa" data-qa-geometry-capacity="owned">
                    <p className="rec-fm-previa-titulo">
                      Vista previa: {conteoDeAulas(lista.aulas.length)}
                      {lista.conEncabezado && columnasLeidas.some((c) => c === null) ? ", las columnas sin nombre conocido se ignoran" : ""}
                    </p>
                    <PulsoTable
                      ariaLabel="Aulas leídas de la lista"
                      densidad="compacta"
                      altoMaximo={220}
                      columnas={camposVisibles.map((c) => ({
                        id: c.campo,
                        encabezado: c.rotulo,
                        ancho: c.campo === "curso" ? 220 : 110,
                        celda: (fila: FilaPrevia) => fila.aula[c.campo] ?? "",
                        valor: (fila: FilaPrevia) => fila.aula[c.campo] ?? "",
                      }))}
                      filas={lista.aulas.map((aula, i) => ({ id: String(i), aula }))}
                      idDeFila={(fila) => fila.id}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </form>
          <footer className="rec-nueva-pie">
            <PistaDeCierre />
            {problema ? <span className="rec-nueva-problema" role="alert">{problema}</span> : null}
            {error ? <span className="rec-nueva-problema" role="alert">{error}</span> : null}
            <PulsoButton variant="secondary" size="sm" type="button" disabled={ocupado} onClick={panel.cerrar}>Cancelar</PulsoButton>
            <PulsoButton variant="primary" size="sm" type="submit" form={`${ids}-form`} disabled={ocupado || !porAgregar.length || Boolean(problema)}>
              {ocupado ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
              {porAgregar.length > 1 ? `Agregar ${conteoDeAulas(porAgregar.length)}` : "Agregar el aula"}
            </PulsoButton>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
