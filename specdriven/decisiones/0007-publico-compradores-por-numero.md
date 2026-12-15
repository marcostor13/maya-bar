# ADR 0007 — El público de compradores cuelga del número de WhatsApp

Fecha: 2026-12-14 · Estado: aceptada · Historia: HU113

## Contexto

Para crear un público personalizado en Meta Ads hace falta un token con `ads_management`
sobre la cuenta publicitaria. Maya no guarda tokens de Meta por empresa: el único token que
tiene es el del número de WhatsApp conectado por Embedded Signup, que ya pide `ads_management`.

## Decisión

La configuración del público (`metaAudience`: cuenta publicitaria, id del público, último
envío y error) se guarda en `WhatsAppAccount`, igual que `metaConversions` (HU109), y usa el
token de ese número.

## Consecuencias

- No hay que pedir otro login de Facebook.
- Si la empresa reconecta el número con otra persona sin acceso a la cuenta publicitaria, la
  sincronización falla y la tarjeta lo explica.
- Con varios números, cada uno puede apuntar a una cuenta publicitaria; lo normal es activarlo
  en uno solo.
