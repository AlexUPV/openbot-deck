# OpenBot Deck · 0.3.0

[English](README.md) · [Instalación](setup/README.es.md) · [Licencia](LICENSE) · [Política del proyecto](CONTRIBUTING.es.md)

**Semilla muy temprana y experimental. No es un producto estable. Puede fallar en otros ordenadores, versiones de OpenBot, idiomas, dispositivos o perfiles. No se garantiza compatibilidad universal, soporte ni mantenimiento futuro. Guarda una copia de tu perfil de Stream Deck antes de probarlo.**

OpenBot Deck es un experimento comunitario independiente que conecta OpenBot de escritorio con Elgato Stream Deck. No es un producto oficial de OpenBot ni de Elgato.

## Funciones

- Botones de agentes: abren chats existentes, muestran actividad observada localmente, avatares de peluche y un borde para el chat seleccionado.
- Accesos a canales, incluidos los que estén dentro de secciones plegadas.
- Hilos y actualización: subcarpetas e hilos de canal dentro de las carpetas, contador de no leídos, tecla «Hilos» para los hilos de tareas y tecla «Actualizar» que lo regenera todo tras cambios en OpenBot.
- Carpetas: carpetas opcionales de agentes que reproducen las secciones de la barra lateral de OpenBot, en azul OpenBot, con bolitas de actividad mientras alguno de sus agentes trabaja.
- Seguimiento ON/OFF: inicia o detiene las consultas de estado y las animaciones.
- Dictado: inicia/detiene la transcripción al borrador activo. Otro botón permite descartar la grabación. Nunca pulsa Enviar.
- Voz en directo: iniciar/terminar, silenciar/activar el micrófono, interrumpir una respuesta y cambiar la velocidad. **A diferencia del dictado, la voz en directo puede enviar los turnos hablados al agente y utilizar sus proveedores de IA configurados.**
- Comprobación de versiones publicadas con aviso. Nunca descarga ni instala cambios automáticamente. OFF también detiene las comprobaciones en segundo plano.

## Requisitos

| Componente | Requisito |
| --- | --- |
| Sistema | macOS 13 o posterior; Windows y Linux no están implementados |
| Stream Deck | Software 6.6 o posterior, compatible con complementos Node.js 20 |
| Dispositivo | Teclado Stream Deck compatible; el configurador automático está limitado a 5 × 3 teclas |
| OpenBot | Aplicación de escritorio instalada, abierta y configurada por cada usuario |
| Compilación | Node.js 20.9+, npm, Python 3.9+, `/usr/bin/sqlite3` y herramientas de desarrollo de Apple (`swiftc`) |
| Permisos | Accesibilidad para Stream Deck y micrófono para OpenBot |
| Voz | Micrófono y dictado/voz de OpenBot operativos; pueden requerir modelos, cuentas y costes según la configuración de OpenBot |
| Red | npm para dependencias, GitHub para consultar versiones y los servicios que utilice cada instalación de OpenBot |

El complemento no requiere claves de proveedores de IA ni incluye credenciales. Cada persona configura sus propios servicios en OpenBot.

## Iconos de control

Los controles no llevan texto; se conservan los nombres de los canales. La paleta es cian: más brillo y borde iluminado indican llamada, grabación o actualización activa; gris azulado indica controles no disponibles o silenciados. La posición del interruptor señala ON/OFF. El micrófono silenciado lleva una raya, cancelar usa una X e interrumpir una respuesta usa un cuadrado. La velocidad se representa mediante una línea cuya longitud varía.

![Ejemplo ficticio de controles](docs/controls.svg)

Es una ilustración generada con nombres de canal ficticios, no un perfil exportado. El inspector explica cada tecla y permite probarla.

## Instalación en las páginas que tú elijas

Sigue [setup/README.es.md](setup/README.es.md). Elige **tu perfil y tus números de página** mediante `--controls-page` y `--agents-page`. No se distribuye ningún perfil, configuración de páginas, cuenta, listado de agentes ni canales de un usuario real.

El configurador requiere dos páginas existentes vacías o con acciones de este complemento y navegación. Guarda una copia privada, rechaza acciones ajenas y comprueba que las otras páginas y archivos del perfil no cambian. Otros tamaños y más de 13 agentes requieren adaptación o configuración manual; no se omiten agentes silenciosamente.

## Código y datos personales separados

```text
workspace/
├── package/                 # Código, pruebas, documentación e instalación compartibles
└── local_dont_share/        # NUNCA COMPARTIR: complemento generado, datos y copias locales
```

La compilación descubre los agentes y canales del ordenador donde se ejecuta y guarda la configuración **fuera de este paquete**, en la carpeta privada hermana. Aquí no deben aparecer complementos `.sdPlugin` generados, bases de datos, perfiles exportados, registros, capturas, API keys ni configuraciones personales. El estado de ejecución se guarda en Application Support. `npm run package` exporta únicamente una lista explícita de archivos.

## Desarrollo

```sh
npm ci
npm run build
npm test
npm run validate
npm run package
```

Utiliza un WebSocket local con Stream Deck, metadatos SQLite en modo lectura y un pequeño auxiliar nativo de accesibilidad. No lee los mensajes de la base de datos, modifica la BD de OpenBot, captura audio por sí mismo ni administra credenciales. Depende de etiquetas internas y del esquema de OpenBot; una actualización puede romperlo. Más información en [docs/ARCHITECTURE.es.md](docs/ARCHITECTURE.es.md).

El flujo de GitHub ejecuta en Linux las pruebas de lógica y los datos/controles ficticios. No acredita accesibilidad de macOS, compilación del auxiliar nativo, captura de micrófono ni reproducción real; esas comprobaciones deben hacerse en macOS.

## Una semilla para que otros continúen

Las versiones 0.1.0 a 0.3.0 se ofrecen como punto de partida. El repositorio de origen está pensado como referencia congelada, no como una cola de aportaciones mantenida. Haz un fork y desarrolla tu propia continuación bajo licencia MIT. No se promete atender incidencias, pull requests, integraciones ni soporte. Podría enlazarse una continuación recomendada si su responsable acepta. Cada fork debe elegir su propia fuente de actualizaciones; nunca se cambia automáticamente la confianza a otra persona.

Consulta [CONTRIBUTING.es.md](CONTRIBUTING.es.md), [SECURITY.es.md](SECURITY.es.md) y [CHANGELOG.es.md](CHANGELOG.es.md). Bloub conserva su licencia MIT, incluida en [docs/LICENSE-Bloub.txt](docs/LICENSE-Bloub.txt).

[Licencias de terceros y límites de redistribución](docs/THIRD_PARTY_NOTICES.es.md).
