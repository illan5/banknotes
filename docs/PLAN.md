# Plan

Estado: versión 1.1.0 publicada en billetesdelola.com, repo público en github.com/illan5/banknotes. De la fase 6 quedan la primera copia de seguridad y la consulta legal.

**(Tú)** = lo haces a mano en una web. **(Claude)** = se lo pides a Claude en VS Code.

## Fase 0: arrancar en local
- [x] (Tú) Node 22.23.4 o superior y Git instalados
- [x] `npm install` y `npm run dev`: se ve "Cada billete me lo trajo alguien"
- [x] (Tú) Repo **público** en GitHub y primer push

## Fase 1: Cloudflare, dominio y primer despliegue
- [x] (Tú) Cuenta de Cloudflare con email verificado
- [x] (Tú) 2FA en Cloudflare, GitHub y correo
- [x] (Tú) Comprar el dominio en Cloudflare
- [x] (Tú) Activar R2 en el panel (puede pedir tarjeta)
- [x] `npx cf auth login`
- [x] `npx cf d1 create --name banknotes-db --primary-location-hint weur` (id: `c6732702-7d42-4138-93ea-c431db328ec6`)
- [x] `npx cf r2 buckets create --name banknotes-photos --location-hint weur`
- [x] (Claude) Completar `cloudflare.config.ts` con el dominio y el id
- [x] `npm run deploy` y abrir el dominio

## Fase 2: web pública
- [x] (Claude) Migraciones, divisas ISO 4217 y billetes de ejemplo solo en local (`npm run seed:local`)
- [x] (Claude) Inicio como `design/mock`
- [x] (Claude) Ficha (giro con el dedo o clic, esquina doblada) y grupo de divisa
- [x] (Claude) Pestaña "Amigos": tabla de amigos en la base de datos, y qué billetes trajo cada persona
- [x] (Claude) Pestaña "Sobre Lola"
- [x] (Tú) En "Sobre Lola", cambiar el texto inventado por la historia real antes de publicar
- [x] (Claude) Tabla de divisas con banderas y mapa del mundo
- [x] (Claude) Cambio a euros diario (03:17 UTC), con enlace a ExchangeRate-API
- [x] Migraciones: primero `npx cf d1 migrations apply ID --local`; en producción, sin `--local`
- [x] `npm run deploy` de la fase 2
- [x] (Tú) Abrir Workers en el panel para crear el subdominio `workers.dev` de la cuenta (el cron lo exige; la web sigue sin usarlo)
- [x] `npx cf workers triggers deploy` para activar el cron
- [x] Al día siguiente, comprobar el cambio a euros en producción

## Fase 3: cerrar el admin (antes de programarlo)
- [x] (Tú) Cloudflare Zero Trust, plan gratuito (equipo `noisy-bush-fbf3`)
- [x] (Tú) Añadir One-time PIN como método de acceso (ya no viene activado)
- [x] (Tú) Grupo de Access "Banknotes admins" con los correos de los dos admins; para añadir otro basta con sumar su correo
- [x] (Tú) Aplicación self-hosted: hostname del dominio y ruta `admin`
- [x] (Tú) Política Allow solo para el grupo "Banknotes admins"
- [x] Ajustes de la aplicación: sesión de una semana, solo One-time PIN y cookie HttpOnly
- [x] AUD `5f0273f99c5fa562b054dcdd970d4cf7de6e3333797c672018f48900ddeb4379` y equipo `noisy-bush-fbf3.cloudflareaccess.com` (no son secretos)
- [x] (Tú) En incógnito, entran los dos admins y no entra un correo de fuera del grupo (ya comprobado: sin sesión, `/admin` y `/admin/api/test` piden código)

## Fase 4: añadir billetes desde el móvil
- [x] (Claude) 4.1 Acceso: middleware que valida el token de Access, control de `Origin` y portada del panel
- [x] (Claude) 4.2 Añadir: foto de anverso y reverso, cuatro esquinas, recorte, datos, amigo y borrador
- [x] (Claude) 4.3 Gestionar: editar, publicar, volver a borrador y borrar
- [x] (Claude) 4.4 Amigos y foto de Lola (sin foto se ve el dibujo, `src/assets/lola.svg`)
- [x] 4.5 Desplegar y subir un billete real desde el móvil
- [x] (Claude) 4.6 Enlace personal, único y con caducidad, para que cada amigo suba su foto; se aprueba antes de publicarla
- [x] (Claude) 4.7 Convertir siempre en grabado las fotos de amigos y de Lola; la original queda privada y se puede elegir desde el panel
- [x] (Claude) 4.8 En la portada, girar los billetes sueltos y pasar los de un montón deslizando el dedo

## Fase 5: autocompletar con IA
- [x] (Tú) API key en platform.claude.com con poco saldo, límite mensual y sin recarga automática
- [x] (Tú) `npx cf workers secrets update ANTHROPIC_API_KEY --worker banknotes`
- [x] (Tú) La misma clave en `.dev.vars` para local. Nunca pegarla en el chat
- [x] (Claude) `/admin/api/analyze` y botón "Rellenar con IA": reconoce el billete, busca en internet y cita las fuentes; si falla, el formulario se rellena a mano
- [x] (Claude) Fecha de registro de cada billete (`created_at`); `year` es el año del diseño
- [x] Tras otro despliegue, comprobar que el secreto sigue funcionando

## Fase 6: revisión final de seguridad (el repo ya es público)
- [ ] (Tú) Consultar con el asesor legal las normas de reproducción de billetes (no bloquea el resto)
- [x] `/admin` cerrado en incógnito; sin URLs `workers.dev` ni de preview
- [x] Una foto de `private/` no se puede abrir
- [x] `git log -p | grep "sk-ant"` no devuelve nada
- [x] Las fotos publicadas no llevan GPS
- [x] Escaneo de secretos y push protection activos en GitHub
- [x] (Claude) Cabeceras de seguridad en las páginas públicas
- [x] (Claude) `npm run backup`: copia de D1 y de las fotos, fuera del repo
- [x] (Tú) Hacer la primera copia con `npm run backup` y repetirla de vez en cuando
- [x] Comprobar que la tarea diaria guarda los cambios a euros en producción

## Versión 1.1.0
Sin migraciones ni datos nuevos. Un commit por bloque y un solo despliegue al final.
- [x] 1.1 Safari: (Tú) activar "Permitir automatización remota" en Safari del Mac; (Claude) probar giro, montones, mapa, recorte de fotos y enlace de amigo, y corregir lo que falle
- [ ] (Tú) Repasar con un iPhone prestado lo que se hace con el dedo: girar, pasar un montón y subir una foto
- [x] (Claude) 1.2 Icono de la web: pestaña del navegador y pantalla de inicio del móvil
- [x] (Claude) 1.3 Miniatura propia al compartir un billete: su foto sobre la mesa, en JPEG de 1200x630, con el binding de Cloudflare Images y en caché. Si falla, la imagen general. Solo billetes publicados
- [x] (Claude) 1.4 "El último en llegar" en la portada: una línea con enlace al billete publicado con el `created_at` más reciente
- [x] (Claude) Notas en `CHANGELOG.md`, `npm version minor` y etiqueta
- [x] Desplegar y comprobar: miniatura en WhatsApp, icono en el móvil y versión en el pie

## Versión 1.2.0
Con una migración (`0008_friend_display_name.sql`): se aplica antes de desplegar.
- [x] (Claude) Portada: número de billetes junto al de divisas, y los más recientes arriba
- [x] (Claude) Amigos: nombre completo privado y nombre que se muestra, con tres opciones o escrito a mano
- [x] (Claude) Panel: tijeras y pegamento sobre la misma madera (1.2.1), valor total en euros (privado) y enlace a Billetes en el menú
- [x] Desplegar y comprobar (1.2.0 y 1.2.1)
- [x] (Tú) Elegir en Amigos cómo se muestra cada persona

## Versión 1.3.0
Con una migración (`0009_serial_number.sql`): se aplica antes de desplegar.
- [x] (Claude) Número de serie: lo lee "Rellenar con IA" o se escribe a mano; en el panel y con los demás datos en la página del billete (1.3.1)
- [x] Desplegar y comprobar (1.3.0 y 1.3.1)
- [x] (Claude) Añadir el número a los 24 billetes que ya estaban

## Versión 1.4.0
Sin migraciones. Subir un billete con menos pasos.
- [x] (Claude) Las esquinas se detectan solas en el navegador, sin IA; si no se ven claras, se ponen a mano
- [x] (Claude) Lupa al arrastrar una esquina, y esquinas y líneas en fucsia
- [x] (Claude) Tras recortar el anverso se abre la cámara para el reverso
- [x] (Claude) Con las dos fotos de un billete nuevo, "Rellenar con IA" empieza solo, una única vez
- [x] Desplegar y comprobar
- [x] (Tú) Subir un billete desde el móvil: que la cámara se abra sola para el reverso

## Versión 1.5.0
Sin migraciones.
- [x] (Claude) Intercambiar anverso y reverso al editar o añadir un billete
- [x] (Claude) Volver a recortar un billete guardado, desde su foto original (privada, solo en `/admin`)
- [x] (Claude) Divisa, valor y año identifican un billete: si ya existe, pregunta si se reemplaza o se descarta
- [x] Desplegar y comprobar
- [x] (Tú) Los dos billetes de 5 libras de 2016 se quedan: son distintos, de Inglaterra y de Escocia
- [x] (Claude) Botón "Guardar los dos" en el aviso de billete repetido (1.5.1)
- [x] Desplegar y comprobar la 1.5.1
- [x] (Claude) El montón con el primer billete de la colección cierra la portada (1.5.2)

## Versión 1.6.0
Con una migración (`0010_about_page.sql`): se aplica antes de desplegar.
- [x] (Claude) La IA solo empieza sola en billetes nuevos: comprobado que no lo hace al editar, recortar o cambiar fotos
- [x] (Claude) Lola sale en Amigos con el retrato de «Sobre Lola»
- [x] (Claude) Textos de «Sobre Lola» editables en el panel, y el primer billete de la colección en la página
- [x] (Claude) Montones: anverso, reverso y siguiente billete
- [x] (Claude) Los billetes giran como papel
- [x] Desplegar y comprobar

## Versión 2.0.0
Con una migración (`0011_english_currencies.sql`): se aplica antes de desplegar.
La web en dos dominios: billetesdelola.com en español y banknotesoftheworld.com en inglés («Banknotes of the World»).
Mismas rutas, billetes y fotos. El panel, solo en español y en billetesdelola.com.
- [x] (Claude) Paso 1: el idioma se elige en cada visita según el dominio; el `/admin` del inglés lleva al español
- [x] (Claude) Paso 2: textos, divisas, descripciones e imagen para compartir en inglés
- [x] (Tú) La página «About» en inglés habla de la colección, con los retratos de Jose y Lola
- [x] (Tú) Revisar las traducciones
- [x] (Claude) Paso 3: enlace «English / Español» en la misma página, aviso según el idioma del navegador y `hreflang`
- [x] (Claude) Paso 4: descripción y «Sobre Lola» en los dos idiomas en el panel, y la IA escribe las dos
- [x] (Tú) Comprar el dominio en Cloudflare
- [x] Paso 5: copia de seguridad, migración, traducciones, desplegar y comprobar los dos dominios
- [x] (Claude) www.banknotesoftheworld.com redirige a la dirección sin www (2.0.1), y www.billetesdelola.com también (2.0.2)
