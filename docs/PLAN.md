# Plan

Estado: proyecto base creado. Siguiente: fase 0.

**(Tú)** = lo haces a mano en una web. **(Claude)** = se lo pides a Claude en VS Code.

## Fase 0: arrancar en local
- [ ] (Tú) Node 22.23.4 o superior y Git instalados
- [ ] `npm install` y `npm run dev`: se ve "Cada billete me lo trajo alguien"
- [ ] (Tú) Repo **privado** en GitHub y primer push

## Fase 1: Cloudflare, dominio y primer despliegue
- [ ] (Tú) Cuenta de Cloudflare con email verificado
- [ ] (Tú) 2FA en Cloudflare, GitHub y correo
- [ ] (Tú) Comprar el dominio en Cloudflare
- [ ] (Tú) Activar R2 en el panel (puede pedir tarjeta)
- [ ] `npx cf auth login`
- [ ] `npx cf d1 create --name banknotes-db --location-hint weur` (guardar el id)
- [ ] `npx cf r2 buckets create --name banknotes-photos --location-hint weur`
- [ ] (Claude) Completar `cloudflare.config.ts` con el dominio y el id
- [ ] `npm run deploy` y abrir el dominio

## Fase 2: web pública
- [ ] (Claude) Migraciones, divisas ISO 4217 y billetes de ejemplo solo en local
- [ ] (Claude) Inicio, grupo de divisa, ficha y tabla de divisas como `design/mock`
- [ ] (Claude) Cambio a euros diario, con enlace a ExchangeRate-API
- [ ] Migraciones: primero `npx cf d1 migrations apply ID --local`; en producción, sin `--local`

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
- [ ] Subir un billete real desde el móvil

## Fase 5: autocompletar con IA
- [ ] (Tú) API key en platform.claude.com con poco saldo, límite mensual y sin recarga automática
- [ ] (Tú) `npx cf workers secrets update ANTHROPIC_API_KEY --worker banknotes`
- [ ] (Tú) La misma clave en `.dev.vars` para local. Nunca pegarla en el chat
- [ ] (Claude) `/admin/api/analyze`; si falla, el formulario se rellena a mano
- [ ] Tras otro despliegue, comprobar que el secreto sigue funcionando

## Fase 6: antes de hacer público el repo
- [ ] `/admin` cerrado en incógnito; sin URLs `workers.dev` ni de preview
- [ ] Una foto de `private/` no se puede abrir
- [ ] `git log -p | grep "sk-ant"` no devuelve nada
- [ ] Las fotos publicadas no llevan GPS
- [ ] Normas de reproducción de billetes revisadas (el euro tiene reglas del BCE)
- [ ] Escaneo de secretos y push protection activos en GitHub
- [ ] Copia de seguridad de D1 y de las fotos
