# Plan

Estado: fases 0 y 1 hechas, web en billetesdelola.com, repo público en github.com/illan5/banknotes. Siguiente: fase 2.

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
- [ ] Migraciones: primero `npx cf d1 migrations apply ID --local`; en producción, sin `--local`
- [ ] `npm run deploy` y, al día siguiente, comprobar que hay cambio a euros en producción

## Fase 3: cerrar el admin (antes de programarlo)
- [ ] (Tú) Cloudflare Zero Trust, plan gratuito, con One-time PIN
- [ ] (Tú) Aplicación self-hosted: hostname del dominio y ruta `admin`
- [ ] (Tú) Política Allow solo con tu email; sesión de una semana
- [ ] (Tú) Apuntar el AUD tag y el dominio de equipo (`xxx.cloudflareaccess.com`)
- [ ] En incógnito, `/admin` y `/admin/api/test` piden código

## Fase 4: añadir billetes desde el móvil
- [ ] (Claude) Middleware que valida el token de Access
- [ ] (Claude) Foto de anverso y reverso, cuatro esquinas, recorte y subida
- [ ] (Claude) Editar, borrar y borradores
- [ ] (Claude) Cambiar la foto de Lola (ahora es un dibujo, `src/assets/lola.svg`)
- [ ] (Claude) Enlace personal, único y con caducidad, para que cada amigo suba su foto; se aprueba antes de publicarla
- [ ] Subir un billete real desde el móvil

## Fase 5: autocompletar con IA
- [ ] (Tú) API key en platform.claude.com con poco saldo, límite mensual y sin recarga automática
- [ ] (Tú) `npx cf workers secrets update ANTHROPIC_API_KEY --worker banknotes`
- [ ] (Tú) La misma clave en `.dev.vars` para local. Nunca pegarla en el chat
- [ ] (Claude) `/admin/api/analyze`; si falla, el formulario se rellena a mano
- [ ] Tras otro despliegue, comprobar que el secreto sigue funcionando

## Fase 6: revisión final de seguridad (el repo ya es público)
- [ ] `/admin` cerrado en incógnito; sin URLs `workers.dev` ni de preview
- [ ] Una foto de `private/` no se puede abrir
- [ ] `git log -p | grep "sk-ant"` no devuelve nada
- [ ] Las fotos publicadas no llevan GPS
- [ ] Normas de reproducción de billetes revisadas (el euro tiene reglas del BCE)
- [x] Escaneo de secretos y push protection activos en GitHub
- [ ] Copia de seguridad de D1 y de las fotos
