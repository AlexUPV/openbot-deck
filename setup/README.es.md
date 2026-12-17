# Instalación y recuperación

[English](README.md)

**Software experimental muy temprano. Guarda una copia de tu perfil; puede no funcionar en tu equipo.**

## Requisitos

macOS 13+, Stream Deck 6.6+ con soporte Node.js 20, OpenBot de escritorio abierto y configurado, Node.js 20.9+ con npm, Python 3.9+, SQLite del sistema y herramientas de desarrollo de Apple (`swiftc`). Para instalarlas: `xcode-select --install`.

El configurador automático solo admite páginas existentes de un teclado de 5 × 3. Más de 13 agentes u otros dispositivos requieren adaptación/configuración manual. El complemento necesita accesibilidad para Stream Deck y permiso de micrófono para OpenBot. La voz debe funcionar primero en OpenBot; sus modelos o proveedores pueden tener requisitos y costes propios. El complemento no necesita claves de IA.

## Primera instalación

1. Conserva `package/` en una ubicación estable. Dentro de esa carpeta:

```sh
npm ci
npm run install:local
```

La compilación descubre tus propios agentes y canales. Genera el complemento y su configuración en la carpeta hermana `local_dont_share/` y lo enlaza al directorio Plugins de Stream Deck. No importa perfiles ni cuentas de otra persona.

2. Concede accesibilidad a Stream Deck y micrófono a OpenBot en Ajustes del Sistema → Privacidad y seguridad. Las solicitudes del sistema las aprueba el usuario.
3. Crea dos páginas vacías en el perfil que elijas, con flechas de navegación si quieres. Cierra Stream Deck por completo.
4. Localiza tu perfil en `~/Library/Application Support/com.elgato.StreamDeck/ProfilesV3/`; su `manifest.json` contiene el nombre. Localiza tus canales en `../local_dont_share/com.community.openbot-agents.sdPlugin/config.json`. Mantén ese archivo privado.
5. Usa **tu propia ruta, tus páginas y hasta cinco identificadores de canal**:

```sh
python3 setup/configure.py --profile '/ruta/absoluta/a/tu.sdProfile' --controls-page 2 --agents-page 3 --channel-id 'TU_IDENTIFICADOR_DE_CANAL'
```

Añade `--folders` para agrupar los agentes en carpetas que reproducen las secciones principales de la barra lateral de OpenBot (hasta 14 elementos por carpeta, con subcarpetas e hilos de canal). Las carpetas se incluyen en el complemento como perfiles propios: si cambias las secciones en OpenBot, pulsa la tecla «Actualizar» (o ejecuta `python3 setup/sync.py`), que recompila y vuelve a aplicar las páginas con los ajustes guardados. La primera vez que se abre una carpeta, Stream Deck puede pedir instalar su perfil y tardar unos segundos.

Los números 2 y 3 son ejemplos; puedes elegir otros. Las páginas deben existir. En una reconfiguración puedes omitir `--channel-id` para conservar los canales elegidos antes. El script rechaza páginas con acciones ajenas y no modifica las otras secciones del perfil.

6. Abre Stream Deck y prueba navegación, canales, dictado y voz. El dictado solo modifica el borrador; la conversación por voz puede enviar turnos hablados.

## Reinstalar o reconstruir

Mantén juntas las carpetas `package/` y `local_dont_share/`. Cierra Stream Deck, ejecuta `npm run install:local` y vuelve a abrirlo. Las páginas no se cambian automáticamente. Si moviste el proyecto, revisa y actualiza el enlace antiguo del complemento; el instalador no sobrescribe otra instalación.

Si perdiste las páginas, vuelve a compilar y ejecuta `setup/configure.py` indicando tus páginas y perfil. Si hay acciones de otro complemento, muévelas tú o elige páginas vacías.

## Restaurar el último cambio del perfil

Primero muestra la operación sin modificar nada:

```sh
python3 setup/restore.py
```

Después de revisar la vista previa y cerrar Stream Deck:

```sh
python3 setup/restore.py --apply
```

Solo restaura las páginas cambiadas por esa instalación y guarda antes otra copia de seguridad. Las copias completas anteriores permanecen en `../local_dont_share/backups/` para recuperación manual.

## Avisos de nuevas versiones

Elige el repositorio público GitHub en el que confías; no requiere token. La elección se guarda solo en la configuración privada generada:

```sh
OPENBOT_DECK_RELEASE_REPOSITORY='TU_USUARIO/TU_REPOSITORIO' npm run build
```

Se conserva en las siguientes compilaciones. Sin repositorio no se hacen consultas. Con seguimiento ON se comprueba al arrancar y después una vez al día. El botón Versiones abre la página del repositorio. Revisa e instala manualmente cada versión; no se ejecuta código descargado. Cada fork debe configurar y mantener su propia fuente.

## Compartir

```sh
npm run package
```

Comparte únicamente `OpenBot_Deck_0.3.2_Source.zip`. Se incluyen archivos de una lista explícita de código, pruebas, documentación e instalación. Quedan fuera dependencias, complementos generados, identificadores personales, capturas, registros y copias de perfiles. Nunca compartas `local_dont_share/` ni el directorio padre completo.
