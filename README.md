# Agenda de hitos 2027 · Comunicación estratégica

Tablero interactivo para validar, con el equipo de comunicación estratégica, la agenda de hitos 2027 de la Secretaría de Paz y Cultura Ciudadana (SPCC) de Santiago de Cali: fechas importantes, líneas estratégicas y proyectos de inversión.

**Documento de trabajo, borrador para validación.** No es una publicación oficial de la Alcaldía.

## Qué muestra

- **Calendario anual:** hitos por prioridad (A, B, C), festivos, recesos escolares, Ley de Garantías y empalme. Al elegir un hito se marca su ventana de preparación de piezas.
- **Proyectos de inversión:** los 7 proyectos BP con su ubicación en el Plan de Desarrollo 2024-2027 y sus productos MGA. No hay cifras de presupuesto.
- **Red:** proyecto BP → línea estratégica → hito.
- **Matriz:** carga de hitos por línea y por mes.
- **Tabla y ficha de cada hito:** fuente, justificación, líneas y la propuesta de comunicación (mensaje clave, antelación y canales), todo en borrador.

## Cómo verlo en local

Es un sitio estático, sin dependencias externas: D3 v7 y las fuentes van en `lib/`.

```powershell
python -m http.server 8765
# abrir http://127.0.0.1:8765/
```

## De dónde salen los datos

`datos/agenda.js` se genera con `03_apoyos/agenda_2027/scripts/exportar_sitio.py`, en el repositorio de trabajo del Observatorio. **No se edita a mano.** El exportador solo publica campos de una lista blanca: quita la evidencia interna y no incluye datos personales ni cifras presupuestales. Cada hito enlaza a su fuente pública.

## Licencias

- D3: ISC.
- Inter, Manrope y Departure Mono: SIL Open Font License 1.1 (ver `lib/fuentes`).
