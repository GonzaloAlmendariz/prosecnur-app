# ADR 0162: Protección del diseño del estudio con clave

Estado: Propuesto

Fecha: 2026-12-11

## Contexto

Gonzalo quiere entregar el `.pulso` de un estudio al equipo para que haga Material de campo, Monitoreo y
Procesamiento, sin que alguien cambie por accidente una cuota, un distrito, un parámetro de Cálculo de muestra o una
hoja de zona. El diseño se tiene que poder ver, pero no cambiar, salvo con una clave sencilla que él pone en Ajustes.

## Decisión

1. **Qué protege.** Cálculo de muestra, Hojas de ruta y el tipo de estudio de la Ficha (sección `perfiles` del
   Planner, que fija el modo de los módulos). El nombre, el código, el cliente, el color, el equipo, los códigos de
   resultado, la etapa y la ventana de campo siguen editables: son del trabajo del equipo.
2. **Qué viaja en el `.pulso`.** La clave de sesión `proteccion_diseno` (schema `proteccion_diseno/v1`) con
   `activa`, `sal`, `hash` (SHA-256 de `sal:clave`) y `desde`. Nunca la clave. Es una protección contra cambios
   accidentales, no seguridad: quien sepa editar el `state.rds` la puede quitar.
3. **Desbloqueo por sesión.** Con la clave, el diseño queda desbloqueado en la sesión que la escribió; el desbloqueo
   vive fuera de la sesión y no se guarda. Un `.pulso` protegido abre siempre bloqueado. Quien pone la clave queda
   desbloqueado para seguir trabajando. Quitar la protección pide la clave.
4. **El motor decide.** Con el diseño bloqueado:
   - un filtro rechaza con 423 `E_DISENO_PROTEGIDO` las rutas que existen para cambiar el diseño (lista en
     `.proteccion_diseno_rutas()`), antes del handler, así que tampoco lanzan jobs;
   - cualquier otra escritura bajo `/api/calc-muestra/` o `/api/hojas-ruta/` se compara por la huella del diseño
     (configuración de cada corrida, muestra y cuota de Hojas de ruta, muestra rural y las claves de diseño de
     Cálculo); si cambió, se restaura lo que había y la respuesta pasa a 423. La posición de la UI, las vistas previas,
     las descargas y los reportes no cuentan como diseño.
5. **La UI acompaña.** El estado (`GET /api/project/proteccion-diseno`) trae la misma lista de rutas y el cliente no
   pide lo que el motor rechazaría. Las páginas de Cálculo de muestra y Hojas de ruta apagan sus campos,
   interruptores y casillas; navegación, vistas y descargas quedan libres. Si el motor rechaza un cambio que la UI no
   vio venir (elegir un distrito en el mapa), la página se vuelve a montar con lo guardado. La barra de los dos
   módulos muestra un candado en el color del módulo que pide la clave; Ajustes suma la sección Proyecto con la
   protección.

## Consecuencias

- Una versión de la app anterior a este ADR abre el `.pulso` protegido sin candado: la clave no la entiende.
- Ruta nueva de diseño en esos módulos: si no está en la lista, la huella la cubre; si lanza un job o escribe fuera
  de las claves de la huella, hay que sumarla a la lista.
- La clave olvidada no se recupera desde la app.
