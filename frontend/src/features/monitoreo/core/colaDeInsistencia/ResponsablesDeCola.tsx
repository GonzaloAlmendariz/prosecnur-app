import type { CausaDeAlerta, ResponsableConCausa, ResponsableDeCola } from "../colaDeInsistenciaModel";
import { ROTULO_DE_CAUSA, fraseDelReparto, medianaDeIntentos, medianaPorLlamar, responsablesPorAlerta } from "../colaDeInsistenciaModel";
import { useFiltrosDeCola } from "../colaDeInsistenciaStore";
import { EstadoChip } from "../../../../components/EstadoChip";
import { formatoConteo } from "../../../../lib/formatoNumero";

const INTENSIDAD: Record<NonNullable<ResponsableDeCola["intensidad"]>, string> = {
  sobre: "insiste más que el equipo",
  en: "en la mediana del equipo",
  bajo: "insiste menos que el equipo",
};

function decimal(valor: number) {
  return valor.toLocaleString("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** El detalle de la marca: la cifra de la persona frente a la del equipo. */
function detalleDeCausa(causa: CausaDeAlerta, item: ResponsableConCausa, medianas: { intentos: number | null; sinLlamar: number }) {
  if (causa === "no-barre") {
    return `${formatoConteo(item.porLlamar)} sin llamar; la mediana del equipo es ${formatoConteo(medianas.sinLlamar)}`;
  }
  return `${item.promedio == null ? "Sin dato" : decimal(item.promedio)} intentos por caso; la mediana del equipo es ${medianas.intentos == null ? "sin dato" : decimal(medianas.intentos)}`;
}

/**
 * Lista de responsables de la cola. La decisión que apoya: con quién del
 * equipo hablar primero y por qué. Arriba quien no barre su lista y después
 * quien insiste poco, cada uno con su marca a la vista; en la barra, intentos
 * por caso frente a la mediana del equipo (la marca vertical, con su cifra en
 * el encabezado). "Sin asignar" va aparte y en gris: un caso sin responsable
 * no es atraso de nadie.
 */
export function ResponsablesDeCola({
  responsables,
  reparto,
}: {
  responsables: readonly ResponsableDeCola[];
  reparto: { porLlamarAsignados: number; repartidos: number | null; equipo: number };
}) {
  const { filtros, cambiar } = useFiltrosDeCola();
  const equipo = responsablesPorAlerta(responsables.filter((item) => !item.sinAsignar));
  const sinAsignar = responsables.find((item) => item.sinAsignar) ?? null;
  const mediana = medianaDeIntentos(responsables);
  const sinLlamarDelEquipo = medianaPorLlamar(responsables);
  const tope = Math.max(1, mediana ?? 0, ...equipo.map((item) => item.promedio ?? 0)) * 1.1;

  return (
    <section className="mon-cola-panel mon-cola-responsables" aria-label="Responsables de la cola">
      <header className="mon-cola-panel-cabecera">
        <b>Responsables</b>
        <span className="mon-cola-antetitulo">En cola</span>
      </header>
      {/* Lo que suma la columna y, aparte, los casos asignados que nadie llamó; la frase entera, en su tooltip. */}
      <p className="mon-cola-reparto" title={fraseDelReparto(reparto)}>
        {formatoConteo(equipo.reduce((suma, item) => suma + item.enCola, 0))} en cola, {formatoConteo(reparto.porLlamarAsignados)} sin llamar
      </p>
      {mediana != null ? (
        <p className="mon-cola-mediana" title={`${decimal(mediana)} intentos por caso: la marca vertical de cada barra`}>
          <i aria-hidden="true" />
          Mediana del equipo: {decimal(mediana)}
        </p>
      ) : null}
      <ul className="mon-cola-responsables-lista">
        {equipo.map((item) => {
          const elegido = filtros.responsable === item.nombre;
          return (
            <li key={item.nombre}>
              <button
                type="button"
                className={`mon-cola-responsable${elegido ? " is-activo" : ""}${item.causa ? " con-causa" : ""}`}
                aria-pressed={elegido}
                title={item.intensidad ? `${item.nombre}: ${INTENSIDAD[item.intensidad]}` : item.nombre}
                onClick={() => cambiar({ responsable: elegido ? null : item.nombre })}
              >
                <b>{item.nombre}</b>
                {item.causa ? (
                  <span className="mon-cola-responsable-causa">
                    <EstadoChip
                      label={ROTULO_DE_CAUSA[item.causa]}
                      tone={item.causa === "no-barre" ? "danger" : "warn"}
                      detail={detalleDeCausa(item.causa, item, { intentos: mediana, sinLlamar: sinLlamarDelEquipo })}
                    />
                  </span>
                ) : null}
                <span className="mon-cola-responsable-medida">
                  <span className="mon-cola-responsable-barra" aria-hidden="true">
                    <i style={{ width: `${((item.promedio ?? 0) / tope) * 100}%` }} className={item.intensidad ? `is-${item.intensidad}` : undefined} />
                    {mediana != null ? <em style={{ left: `${(mediana / tope) * 100}%` }} /> : null}
                  </span>
                  <span>
                    {item.promedio == null ? "sin dato de intentos" : `${decimal(item.promedio)} por caso`}
                    {item.intensidad && item.causa !== "insiste-poco" ? <span className="pulso-sr-only">, {INTENSIDAD[item.intensidad]}</span> : null}
                  </span>
                </span>
                <strong className="is-num">{formatoConteo(item.enCola)}</strong>
              </button>
            </li>
          );
        })}
      </ul>
      {sinAsignar ? (
        <footer className="mon-cola-sin-asignar">
          <b>Sin asignar</b>
          <span title={`${formatoConteo(sinAsignar.enCola)} en cola. Sin llamar y sin responsable.`}>
            {formatoConteo(sinAsignar.porLlamar)} sin llamar
          </span>
        </footer>
      ) : null}
    </section>
  );
}
