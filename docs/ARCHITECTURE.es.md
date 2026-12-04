# Notas de implementación

[English](ARCHITECTURE.md)

- `src/plugin.mjs`: conexión con Stream Deck, teclas visibles, seguimiento y llamadas acotadas al auxiliar nativo.
- `src/status.mjs`: consultas SQLite de metadatos en modo lectura, sin mensajes ni credenciales.
- `src/images.mjs`: dibujo SVG, estados y avatares animados.
- `src/ui-helper.swift`: búsqueda y control mediante accesibilidad. Se amplía a 32 niveles porque el compositor de Electron puede superar 16. Se admite coma o punto tras el nombre del chat y se comprueba su selección.
- `src/updates.mjs`: metadatos públicos de versiones GitHub; solo comparación, sin ejecutar un actualizador.
- `scripts/build.mjs`: descubre la instalación local y compila en la carpeta privada hermana.
- `setup/`: instalación, configuración de páginas y restauración. Solo cambia las páginas elegidas, rechaza acciones ajenas y guarda copia previa.

ON consulta estados cada dos segundos. OFF cancela nuevas consultas y animaciones e invalida resultados pendientes. Navegación y controles de voz siguen disponibles bajo demanda. La lectura no constituye una API estable: cambios del esquema, interfaz, permisos o dispositivos pueden romperla.

La implementación temprana está orientada a macOS y etiquetas de interfaz en español/inglés. No se garantiza un chat remoto, móvil, otro idioma o disposición alternativa. La voz en directo puede enviar turnos; el dictado deja un borrador. Prueba con el compositor vacío y mantén accesible la parada del micrófono.
