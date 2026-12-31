/**
 * Tarjeta "Cloudflare" de Ajustes, Cuentas conectadas, grupo Publicación (contrato de publicación en Cloudflare, 3.1
 * y 3.7): "Token de API", "Identificador de cuenta" y "Probar conexión". Conectada, muestra el token enmascarado y
 * el subdominio leído de la cuenta, tal como lo devuelve Cloudflare.
 *
 * El token viaja una sola vez al backend local al guardar y el campo se vacía en seguida: no se guarda en ningún
 * store ni en `localStorage`, y lo que vuelve es el estado enmascarado (`normalizarConexionCloudflare` descarta
 * cualquier otro campo). Guardar prueba la conexión a continuación. Cada cambio se avisa con
 * `avisarConexionCloudflare` para que Publicación vuelva a leer el estado.
 *
 * Usa la misma ficha que las demás cuentas de Ajustes (`ajustes/FichaDeCuenta.tsx`).
 */

import { useEffect, useId, useState } from "react";

import {
  apiCloudflareConexion,
  apiCloudflareGuardar,
  apiCloudflareProbar,
  apiCloudflareQuitar,
  type EstadoConexionCloudflare,
} from "../../api/publicacionCloudflare";
import { errorLegible } from "../../components/entregables/generacionModelo";
import { PulsoButton } from "../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../components/PulsoField";
import { PulsoInput } from "../../components/PulsoInput";
import { Cloud, KeyRound, Loader2, RefreshCw, Trash2 } from "../../vendor/lucide-react";
import { AccionesDeCuenta, FichaDeCuenta } from "./ajustes/FichaDeCuenta";
import { avisarConexionCloudflare } from "./eventoConexionCloudflare";

type Prueba = "probada" | "rechazada" | "sin_probar";
type Ocupado = "cargar" | "guardar" | "probar" | "quitar" | null;
type Mensaje = { tipo: "ok" | "error"; texto: string } | null;

export const AYUDA_DEL_TOKEN = "En Cloudflare: Mi perfil, Tokens de API, Crear token. Permiso: Cuenta, Workers Scripts, Editar.";
export const AYUDA_DE_LA_CUENTA = "32 caracteres, en Workers y Pages, junto a Account ID.";

const VACIO: EstadoConexionCloudflare = { tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null };

function rotuloDelEstado(e: EstadoConexionCloudflare, prueba: Prueba): { texto: string; tono: "neutral" | "info" | "success" | "warn" | "danger" } {
  if (!e.tieneToken) return { texto: "Sin conectar", tono: "neutral" };
  if (!e.cuenta) return { texto: "Falta la cuenta", tono: "warn" };
  if (prueba === "probada") return { texto: "Conectada y probada", tono: "success" };
  if (prueba === "rechazada") return { texto: "No responde", tono: "danger" };
  return { texto: "Conectada, sin probar", tono: "info" };
}

export function ConexionCloudflare({
  estadoInicial = null,
  abiertaInicial = false,
}: {
  estadoInicial?: EstadoConexionCloudflare | null;
  /** Abierta al llegar desde Publicación ("Abrir Cuentas conectadas", `foco=cloudflare`). */
  abiertaInicial?: boolean;
}) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  const [estado, setEstado] = useState<EstadoConexionCloudflare>(estadoInicial ?? VACIO);
  const [token, setToken] = useState("");
  const [cuenta, setCuenta] = useState("");
  const [ocupado, setOcupado] = useState<Ocupado>(estadoInicial ? null : "cargar");
  const [prueba, setPrueba] = useState<Prueba>("sin_probar");
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const idToken = useId();
  const idCuenta = useId();

  useEffect(() => {
    if (estadoInicial) return;
    let vigente = true;
    apiCloudflareConexion()
      .then((e) => { if (vigente) setEstado(e); })
      .catch((e: unknown) => { if (vigente) setMensaje({ tipo: "error", texto: errorLegible(e).causa }); })
      .finally(() => { if (vigente) setOcupado(null); });
    return () => { vigente = false; };
  }, [estadoInicial]);

  const probar = async () => {
    setOcupado("probar");
    try {
      const r = await apiCloudflareProbar();
      if (r.ok) {
        setEstado((e) => ({ ...e, subdominio: r.subdominio }));
        setPrueba("probada");
        setMensaje({ tipo: "ok", texto: `Cloudflare responde. Los enlaces quedarán en ${r.subdominio}.workers.dev.` });
      } else {
        setPrueba("rechazada");
        setMensaje({ tipo: "error", texto: r.causa });
      }
    } catch (e) {
      setPrueba("rechazada");
      setMensaje({ tipo: "error", texto: errorLegible(e).causa });
    } finally {
      setOcupado(null);
      avisarConexionCloudflare();
    }
  };

  const guardar = async () => {
    setOcupado("guardar");
    setMensaje(null);
    try {
      const nuevo = await apiCloudflareGuardar({ token, cuenta });
      setEstado(nuevo);
      setPrueba("sin_probar");
      avisarConexionCloudflare();
    } catch (e) {
      setMensaje({ tipo: "error", texto: errorLegible(e).causa });
      setOcupado(null);
      return;
    } finally {
      // El token no se queda en la pantalla: viajó una vez al backend local.
      setToken("");
    }
    setCuenta("");
    await probar();
  };

  const quitar = async () => {
    setOcupado("quitar");
    try {
      setEstado(await apiCloudflareQuitar());
      setPrueba("sin_probar");
      setMensaje({ tipo: "ok", texto: "Token y cuenta quitados de este equipo." });
      avisarConexionCloudflare();
    } catch (e) {
      setMensaje({ tipo: "error", texto: errorLegible(e).causa });
    } finally {
      setOcupado(null);
    }
  };

  const rotulo = rotuloDelEstado(estado, prueba);
  const hayAlgo = token.trim().length > 0 || cuenta.trim().length > 0;
  const completa = estado.tieneToken && Boolean(estado.cuenta);
  const libre = ocupado === null;

  const actual = [
    estado.tokenEnmascarado ? `Token ${estado.tokenEnmascarado}` : "Token guardado",
    estado.cuenta ? `cuenta ${estado.cuenta}` : null,
  ].filter(Boolean).join(", ");
  const dondeQuedan = estado.subdominio
    ? `Enlaces en ${estado.subdominio}.workers.dev.`
    : estado.cuenta
      ? "Prueba la conexión para saber en qué dirección quedarán los enlaces."
      : "Falta el identificador de cuenta.";

  return (
    <FichaDeCuenta
      icono={Cloud}
      titulo="Cloudflare"
      paraQue="Da a cada tablero de Presentaciones un enlace público para compartirlo."
      estado={{ texto: ocupado === "cargar" ? "Leyendo" : rotulo.texto, tono: ocupado === "cargar" ? "neutral" : rotulo.tono }}
      actual={`${actual}. ${dondeQuedan}`}
      conectada={estado.tieneToken}
      abierta={abierta}
      onAlternar={() => setAbierta((valor) => !valor)}
      mensaje={mensaje ? { tipo: mensaje.tipo, texto: mensaje.texto } : null}
      tarjeta="cloudflare"
    >
      <PulsoFieldRow className="ajustes-cuenta-campos" geometryGroup="ajustes-cloudflare">
        <PulsoField label="Token de API" hint={AYUDA_DEL_TOKEN} id={idToken}>
          <PulsoInput
            size="sm"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={estado.tieneToken ? "Pega un token nuevo para reemplazarlo" : "Pega el token de Cloudflare"}
            disabled={!libre}
          />
        </PulsoField>
        <PulsoField label="Identificador de cuenta" hint={AYUDA_DE_LA_CUENTA} id={idCuenta}>
          <PulsoInput
            size="sm"
            autoComplete="off"
            spellCheck={false}
            value={cuenta}
            onChange={(e) => setCuenta(e.target.value)}
            placeholder={estado.cuenta ?? "Pega el identificador de cuenta"}
            disabled={!libre}
          />
        </PulsoField>
      </PulsoFieldRow>
      <AccionesDeCuenta>
        <PulsoButton variant="primary" size="sm" onClick={() => void guardar()} disabled={!hayAlgo || !libre}>
          {ocupado === "guardar" ? <Loader2 size={14} className="pulso-spin" /> : <KeyRound size={14} />}
          Guardar
        </PulsoButton>
        {estado.tieneToken ? (
          <PulsoButton variant="secondary" size="sm" onClick={() => void probar()} disabled={!completa || !libre}>
            {ocupado === "probar" ? <Loader2 size={14} className="pulso-spin" /> : <RefreshCw size={14} />}
            Probar conexión
          </PulsoButton>
        ) : null}
        {estado.tieneToken ? (
          <PulsoButton variant="danger" size="sm" onClick={() => void quitar()} disabled={!libre}>
            {ocupado === "quitar" ? <Loader2 size={14} className="pulso-spin" /> : <Trash2 size={14} />}
            Quitar
          </PulsoButton>
        ) : null}
      </AccionesDeCuenta>
    </FichaDeCuenta>
  );
}
