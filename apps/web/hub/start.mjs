// Nitro listens on all interfaces unless told otherwise. Force loopback.
process.env.HOST = process.env.NITRO_HOST = '127.0.0.1'
process.env.PORT = process.env.NITRO_PORT = process.env.HUB_UI_PORT || '1415'
await import('./.output/server/index.mjs')
