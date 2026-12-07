# Hitos 2027 · Subsecretaría de Derechos Humanos y Construcción de Paz

Tablero para revisar con Comunicación Estratégica los hitos 2027 de las 15 líneas estratégicas de la Subsecretaría de Derechos Humanos y Construcción de Paz (Secretaría de Paz y Cultura Ciudadana, Santiago de Cali).

**Borrador de trabajo.** No es una publicación oficial de la Alcaldía.

> Branch `subddhh-hitos-comunicacion-estrategica-2027`: solo la Subsecretaría de DDHH. La versión para toda la Secretaría está en `main`.

## Qué muestra

- **Calendario:** hitos por prioridad (A, B, C), festivos, Ley de Garantías y empalme. Al abrir un hito se marcan las semanas de preparación de piezas.
- **Hitos por línea y mes:** cuántos hitos le tocan a cada línea cada mes.
- **Proyectos, líneas y hitos:** proyecto BP → línea → hito.
- **Listado y ficha:** la fuente, la justificación, las líneas, la antelación y los canales sugeridos de cada hito. El mensaje clave queda por definir con Comunicación Estratégica.
- **Bienvenida:** la primera vez sale una ventana que explica las tres prioridades (A ancla, B de línea, C de contexto). Se puede volver a abrir con «¿Cómo leerlo?», y un botón flotante lleva al inicio.
- **Celular:** el calendario pasa a agenda en lista por mes y la red a un acordeón proyecto › línea › hitos.
- **Para revisar:** el botón «Excel para comentar» descarga un `.xlsx` con los hitos filtrados, columnas amarillas para comentar (con listas desplegables en «¿Se mantiene?», «Rol de la Secretaría» y «Prioridad propuesta») y una hoja «Cómo usar». Lo arma `js/xlsx.js` en el navegador, sin librerías externas. Los filtros y el hito abierto quedan en la URL (por ejemplo `#l=L17&h=INT-40`) y cada ficha tiene un botón para compartirla.

## Cómo verlo en local

Es un sitio estático, sin dependencias externas: D3 v7 y las fuentes van en `lib/`.

```powershell
python -m http.server 8765
# abrir http://127.0.0.1:8765/
```

## De dónde salen los datos

`datos/agenda.js` se genera con `exportar_sitio.py` desde el repositorio de trabajo del Observatorio (`--subsecretaria "DDHH y Construcción de Paz" --sin-mensajes`). **No se edita a mano.** Solo se publican campos de una lista blanca, sin datos personales ni cifras presupuestales, y cada hito enlaza su fuente pública.

## Licencias

- D3: ISC.
- Inter, Manrope y Departure Mono: SIL Open Font License 1.1 (ver `lib/fuentes`).
