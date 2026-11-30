<div align="center">

<img src=".github/readme/icon.png" width="88" height="88" alt="BuffApe Reach">&nbsp;&nbsp;<a href="https://github.com/buffape/buffape"><img src=".github/readme/buffape.png" width="88" height="88" alt="BuffApe"></a>

# BuffApe Reach

**Correo para fundadores y equipos pequeños: una bandeja compartida, novedades para quienes se registraron, y una IA que ordena y redacta.**

[Sitio web](https://buffape.com) · [Ejecútalo](#ejecútalo) · [BuffApe](https://github.com/buffape/buffape) · [Discusiones](https://github.com/buffape/reach/discussions) · [English](README.md)

[![Hecho con BuffApe](https://img.shields.io/badge/built%20with-BuffApe-f5c542)](https://github.com/buffape/buffape) [![CI](https://github.com/buffape/reach/actions/workflows/ci.yml/badge.svg)](https://github.com/buffape/reach/actions/workflows/ci.yml) [![Licencia](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.webp">
  <img src=".github/readme/hero-light.webp" width="1280" alt="La bandeja compartida de Reach en una computadora, con el mismo hilo abierto en un teléfono: las conversaciones del equipo por persona, una nota privada del equipo, y una respuesta que muestra sus comprobaciones y su costo antes de enviarse.">
</picture>

Reach es un producto que estamos construyendo con [BuffApe](https://github.com/buffape/buffape), en abierto. Está en desarrollo: todo lo de abajo está construido y probado, y viene un Reach alojado. Mientras tanto, ejecútalo tú mismo.

## Qué está construido

- **Una bandeja compartida.** Todas las direcciones en un solo lugar: asigna, retén, pospón, deja una nota privada, menciona a un compañero, pon un recordatorio.
- **Una IA que ordena y redacta.** Dice qué es cada correo y redacta la respuesta. Tú la lees y la envías.
- **Personas y consentimiento.** Importa tu lista, y Reach registra quién aceptó recibir tus correos y quién se dio de baja.
- **Novedades.** Escribe una, mira las comprobaciones y el costo antes de enviarla, prográmala, deshazla y lee los resultados.
- **Guías automáticas.** Correos de bienvenida, lista de espera, inversionistas y prueba que funcionan solos cuando los enciendes.
- **Tu propia dirección.** Envía desde tu dominio, y sigue usando Gmail u Outlook a la vez.
- **Un equipo.** Roles e invitaciones, saldo prepagado con Stripe, y exportación y borrado por privacidad.

Las imágenes vienen del prototipo de Reach, con datos de ejemplo. Cada pantalla de arriba está en él: 925 escenas, comprobadas en claro y oscuro.

## Ejecútalo

Necesitas Node 24.16 o más reciente, pnpm 9, Docker y Git.

```sh
pnpm bootstrap   # instala, inicia Postgres, Redis y el almacenamiento, migra y siembra datos
pnpm dev         # la API en 4700, la consola en 4701, la app web en 4702
pnpm ape ui      # el estudio, en 4710
```

| Quién | Dónde | Entrar |
|---|---|---|
| El Owner | `http://127.0.0.1:4701` | `owner@example.test` / `owner-dev-password` (configura el inicio de sesión en dos pasos la primera vez) |
| Un miembro | `http://127.0.0.1:4702` | `member@example.test` / `member-dev-password` |

Las dos personas son ficticias. `pnpm ape seed desk` añade conversaciones de ejemplo, y los correos que Reach "envía" en desarrollo están en `http://127.0.0.1:4700/dev/emails`.

## Despliega el tuyo

```sh
pnpm ape server setup deploy@203.0.113.10   # prepara un servidor Ubuntu limpio
pnpm ape deploy deploy@203.0.113.10         # publica Reach en él
```

Después, una vez: crea el primer Owner en el servidor (`ssh -t <servidor> sudo docker compose -f /srv/reach/compose.yml run --rm ape owner add <tu correo>`, que pide la contraseña), entra, y enciende un servicio de correo en Admin › Services. La habilidad `ape-deploy` en `.claude/skills/` tiene cada paso.

## Estado

En desarrollo, y todavía sin clientes reales. La preparación del servidor y el despliegue están probados en un servidor de pruebas. Viene un Reach alojado; [Discusiones](https://github.com/buffape/reach/discussions) es el lugar para contarnos qué necesitas de él.

## Contribuir

Somos un equipo pequeño con poco tiempo para revisar. Las correcciones pequeñas son bienvenidas. Para una función nueva, abre primero una [discusión](https://github.com/buffape/reach/discussions/categories/ideas). Firma tus commits (`git commit -s`). [CONTRIBUTING.md](CONTRIBUTING.md) tiene el resto, y [Discord](https://discord.gg/5fwtff8hAX) está abierto para preguntas.

## Seguridad

Reporta una vulnerabilidad en privado, nunca en un issue público: consulta [SECURITY.md](SECURITY.md).

## Licencia

[Apache-2.0](LICENSE). © 2026 BuffApe.

## Marcas y forks

La licencia cubre el código, no los nombres. "BuffApe", "BuffApe Reach" y el logotipo del simio son marcas de BuffApe. Haz forks con libertad, y dale a tu fork su propio nombre: [TRADEMARK.md](TRADEMARK.md).
