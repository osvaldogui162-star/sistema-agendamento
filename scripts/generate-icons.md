# Gerar Ícones PWA

Para gerar os ícones PWA, podes usar uma das seguintes opções:

## Opção 1: Usar PWA Asset Generator (Online)

1. Vai a https://www.pwabuilder.com/imageGenerator
2. Faz upload de uma imagem quadrada (mínimo 512x512px)
3. Descarrega os ícones gerados
4. Coloca os ficheiros na pasta `public/icons/`

## Opção 2: Usar RealFaviconGenerator (Online)

1. Vai a https://realfavicongenerator.net/
2. Faz upload de uma imagem (mínimo 260x260px)
3. Configura as opções
4. Descarrega e extrai para `public/icons/`

## Opção 3: Criar Manualmente

Cria uma imagem base de 512x512px com o logo "B" (Barbers Platform) e depois redimensiona para:

- icon-72x72.png
- icon-96x96.png
- icon-128x128.png
- icon-144x144.png
- icon-152x152.png
- icon-192x192.png
- icon-384x384.png
- icon-512x512.png

## Estrutura de Pastas

```
public/
  icons/
    icon-72x72.png
    icon-96x96.png
    icon-128x128.png
    icon-144x144.png
    icon-152x152.png
    icon-192x192.png
    icon-384x384.png
    icon-512x512.png
```

## Design Sugerido

- Fundo: #fbbf24 (amber-400)
- Texto/Logo: #09090b (zinc-950)
- Formato: Quadrado com bordas arredondadas (opcional)
- Tamanho mínimo: 512x512px

