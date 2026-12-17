# Cambios

[English](CHANGELOG.md)

## 0.3.3 — Actualizar carpetas

- La tecla Actualizar reescribe las teclas de las carpetas ya instaladas: los agentes nuevos aparecen en su carpeta sin que Stream Deck vuelva a pedir instalar perfiles. Solo una carpeta nueva lo pide una vez.

## 0.3.2 — Icono de actualizar

- Más separación entre las dos flechas del icono de actualizar.

## 0.3.1 — Estilo de iconos

- Todos los iconos usan el mismo grosor de trazo con extremos y esquinas redondeados; el icono de actualizar es un anillo más pequeño con cada punta de flecha unida a su arco en un solo trazo.

## 0.3.0 — Hilos, subcarpetas y actualización

- Las carpetas reproducen todas las secciones de la barra lateral de OpenBot, también las subsecciones (como subcarpetas) y los hilos de canal. Las secciones vacías no se muestran.
- Contador de no leídos en cada carpeta: respuestas de sus agentes que aún no has leído.
- Nueva tecla «Hilos»: abre los hilos de tareas del agente activo, o la página de hilos.
- Nueva tecla «Actualizar» en la página de controles: recompila el complemento con los agentes, canales y secciones actuales de OpenBot y vuelve a aplicar las páginas (`setup/sync.py`). Stream Deck se cierra y se abre solo; el registro queda en la carpeta privada.
- Un único azul OpenBot en todas las teclas, un icono de actualizar más claro y sin línea superior en carpetas y agentes salvo cuando informa de algo (te espera, en cola, errores).
- Corrección: los agentes internos de OpenBot (como el creador de flujos) ya no aparecen como teclas que no pueden abrir un chat.

## 0.2.0 — Carpetas

- Carpetas de agentes que reproducen las secciones principales de la barra lateral de OpenBot (`setup/configure.py --folders`). Los agentes sin sección siguen directamente en la página de agentes.
- Botones de carpeta dibujados por el complemento con el estilo azulado de OpenBot y el nombre de la sección abajo.
- Bolitas de actividad en la carpeta mientras alguno de sus agentes está trabajando (se detienen con el seguimiento en OFF o con OpenBot cerrado).
- Cada carpeta se distribuye como un perfil incluido en el complemento; al pulsarla se abre y la tecla ← vuelve al perfil anterior. Stream Deck puede pedir instalar cada perfil de carpeta la primera vez, y la primera apertura puede tardar unos segundos.
- Nuevas acciones de Stream Deck: «Carpeta OpenBot» y «Volver».
- La reconfiguración solo sustituye las carpetas creadas por esta herramienta; la restauración también las elimina.
- Corrección: dos copias del perfil en el mismo segundo ya no chocan.

## 0.1.0 — Semilla experimental

- Estados locales, iconos de peluche, animaciones y borde del chat seleccionado.
- Interruptor de seguimiento y accesos a canales existentes.
- Dictado y voz en directo mediante la interfaz de OpenBot.
- Búsqueda de accesibilidad más profunda y nombres de chat con distinta puntuación.
- Páginas elegibles, copias privadas y restauración.
- Código compartible separado de la configuración personal generada.
- Documentación bilingüe, licencia MIT y avisos de nuevas versiones.
- Diagnósticos publicados completos para lectores concurrentes.

No acredita compatibilidad general. Cada persona debe comprobar la transcripción y reproducción de voz en su instalación. Se ofrece para que otros continúen mediante forks.
