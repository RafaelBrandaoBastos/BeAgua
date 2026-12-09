# BeAgua

Aplicação web para explorar os **jardins de chuva** de Belo Horizonte e encontrar bons locais para novos jardins, cruzando a **rede de microdrenagem**, os **cursos d'água** e os **bairros**. Os dados são abertos, publicados pela PBH no [Portal de Dados Abertos](https://dados.pbh.gov.br).


## Índice

1. [Quickstart](#1-quickstart)
2. [Funcionalidades](#2-funcionalidades)
3. [Caso real](#3-caso-real)
4. [Segurança](#4-segurança)
5. [Estrutura](#5-estrutura)
6. [Deploy](#6-deploy-render-serviço-único)
7. [Fontes dos dados](#7-fontes-dos-dados)

---

## 1. Quickstart

🔗 **Acesse a aplicação:** [https://beagua.onrender.com](https://beagua.onrender.com/)
O plano grátis do Render "dorme" quando parado, então a primeira abertura pode levar cerca de 1 minuto.
1. Entre com a conta de teste: usuário `teste`, senha `1224teste`.
2. No menu, abra **Mapa** e explore as camadas.
3. Para gerar relatórios com IA, cadastre uma chave gratuita do Google Gemini em **Configurações → Chave de IA** (veja [2.8](#28-relatório-com-ia)).

### 1.1 Login

Entre com a conta de teste ou com a sua própria conta.

<img src="docs/img/01-login.webp" alt="Tela de login" width="100%">

### 1.2 Criar conta

Na aba **Criar conta**, informe usuário, e-mail, senha (mínimo de 8 caracteres, com letra e número) e, se quiser, uma foto. O cadastro tem captcha.

<img src="docs/img/02-criar-conta.webp" alt="Tela de criar conta, com o captcha" width="100%">

---

## 2. Funcionalidades

### 2.1 Home

Tela inicial do programa **Adote um Jardim de Chuva**. Mostra o total de locais (disponíveis e indisponíveis), uma explicação curta sobre jardins de chuva e atalhos para **Mapa**, **Informações** e **Configurações**.

<img src="docs/img/03-home.webp" alt="Tela inicial (Menu)" width="100%">

### 2.2 Home no celular

O layout é **responsivo**: o cabeçalho mostra só os ícones, os números ficam lado a lado e o bloco explicativo empilha imagem e texto.

<img src="docs/img/04-home-mobile.webp" alt="Tela inicial no celular" width="100%">

### 2.3 Mapa e camadas

O mapa (Leaflet, base OpenStreetMap) tem dois painéis recolhíveis. No painel **Camadas e locais**:

1. **Jardins de chuva:** marcadores verdes (disponível) ou vermelhos (indisponível). **Mostrar apenas disponíveis** esconde os indisponíveis.
2. **Rede de microdrenagem** (laranja): ligada por padrão. O trecho clicado fica vermelho.
3. **Cursos d'água** (azul): ligados por padrão. O curso inteiro é destacado ao clicar. Canais revestidos não exibem APP.
4. **Lista de locais:** seleciona um jardim e o mapa vai até ele.

<img src="docs/img/05-mapa-camadas.webp" alt="Mapa com as camadas ligadas e o painel Camadas e locais" width="100%">

### 2.4 Popup do jardim de chuva

Ao clicar em um jardim, o popup mostra endereço, bairro, regional, área em m² e disponibilidade, com os botões **Informações** e **Gerar relatório com IA**.

<img src="docs/img/06-popup-jardim.webp" alt="Popup de um jardim de chuva" width="100%">

### 2.5 Modo de análise por bairro

Ative **Ligar modo de análise**, escolha um bairro e clique em **Analisar**. Os **pontos roxos** só aparecem depois desse clique: o mapa esmaece o resto da cidade, contorna o bairro com linha tracejada roxa e mostra até 25 sugestões de novos jardins, escolhidas nesta ordem de prioridade: (1) encontros de córregos sem microdrenagem, (2) córregos sem microdrenagem por perto, (3) locais sem jardim de chuva por perto e (4) espaçamento para cobrir o bairro.

<img src="docs/img/07-modo-analise.webp" alt="Modo de análise ligado, com o bairro Serra analisado" width="100%">

> A análise usa só os **critérios** (sem IA) e escreve as justificativas em texto automático. A IA entra apenas no **relatório em PDF**.

> Não são sugeridos pontos em **áreas verdes** (matas, florestas e reservas naturais, do OpenStreetMap, no arquivo `backend/geodados/areas_verdes.json`), e na análise por endereço um local marcado nelas é recusado.

### 2.6 Análise por endereço

Informe um **CEP** e use **Selecionar local**. Arraste o marcador amarelo até o ponto exato e clique em **Confirmar** (ou **Apagar** para recomeçar). Depois clique em **Analisar**: aparece um **único pin roxo**, no local que você marcou, com nota e prioridade (sem sugestões em volta, o que economiza tokens), e um local em cima de um jardim já existente é recusado. A análise considera o raio de **500 m**. O CEP é consultado no ViaCEP e no OpenStreetMap só para achar a posição e não é guardado.

<img src="docs/img/09-analise-endereco.webp" alt="Análise por endereço: CEP, marcador amarelo e botões Confirmar e Apagar" width="100%">

### 2.7 Popup do ponto sugerido

Cada ponto roxo mostra:

1. **Prioridade:** *Adequado* (verde), *Necessário* (amarelo) ou *Urgente* (vermelho). Urgente ocorre quando há **encontro de córregos sem microdrenagem**.
2. **Nota** de 0 a 100 e quantos critérios foram atendidos.
3. **Critérios** recolhíveis: proximidade de curso d'água, ausência ou interrupção da microdrenagem, encontro de córregos e distância de jardins existentes.
4. Botões **Informações** e **Gerar relatório com IA**.

<img src="docs/img/08-popup-prioridade.webp" alt="Popup de um ponto sugerido, com prioridade Urgente e critérios" width="100%">

### 2.8 Relatório com IA

Ao clicar em um ponto roxo ou jardim existente, o botão de relatório:

1. Calcula no servidor os números: critérios, prioridade, rede e cursos em volta, jardins próximos.
2. Pede à IA um texto de análise. A IA **só escreve o texto**; todos os números vêm do cálculo do BeAgua.
3. Gera e baixa um **PDF** com mapa do entorno (1 km), prioridade, critérios, entorno, análise e fontes oficiais.

A IA usa a **sua própria chave** do Google Gemini ([gratuita](https://aistudio.google.com/apikey)), guardada **cifrada** no servidor. Sem chave, o relatório não é gerado.

### 2.9 Informações

Página de apoio que explica os dados do mapa: **jardins de chuva** e regulamento (resumo do Decreto nº 18.706/2024), **rede de microdrenagem**, **cursos d'água** e **análise com IA** (critérios, nota e limites). Ao abrir por um popup, o item selecionado aparece no topo (ex.: "Você abriu o trecho #…").

<img src="docs/img/12-informacoes.webp" alt="Página Informações: regulamento do programa Adote um Jardim de Chuva" width="100%">

### 2.10 Configurações

1. **Conta do usuário:** foto (ou inicial em círculo amarelo), nome e e-mail, com botão **Sair da conta**.
2. **Chave de IA:** cole a chave do Gemini e use **Salvar** ou **Testar**; dá para removê-la depois. Após salva, só os 4 últimos caracteres aparecem.
3. **Dados:** **Atualizar dados** baixa de novo os arquivos da PBH e lista os já baixados, com tamanho e data.

<img src="docs/img/13-configuracoes.webp" alt="Configurações: chave de IA e dados baixados" width="100%">

---

## 3. Caso real

Um exemplo de alagamento real na mesma região que o BeAgua apontou.

### 3.1 Análise do CEP 30380-110

Na **análise por endereço** do CEP **30380-110** (Rua Tenente Renato César, Cidade Jardim), na versão da análise que sugeria pontos num raio de 1 km, o BeAgua apontou o **ponto #1**, que recebeu **prioridade Urgente** (encontro de córregos próximo e sem microdrenagem) e **nota 100/100**, com **4 de 4 critérios** atendidos.

<img src="docs/img/10-caso-real-analise.webp" alt="Análise do CEP 30380-110: ponto #1 com prioridade Urgente, nota 100/100 e 4 de 4 critérios" width="100%">

### 3.2 O alagamento real

A mesma rua já sofreu um **alagamento real**, com a água tomando a rua e os carros ilhados.

<img src="docs/img/11-caso-real-enchente.webp" alt="Alagamento real na região apontada pelo BeAgua" width="100%">

> [!WARNING]
> **Como ler este caso:** os critérios do BeAgua apontaram um ponto onde já houve problema de drenagem. É um exemplo ilustrativo, não uma validação estatística. A análise é só um indicativo para vistoria e não substitui estudo técnico.

---

## 4. Segurança

1. Só usuários autenticados usam o app (Supabase Auth); senha, e-mail e perfil ficam no Supabase.
2. A chave de IA é cifrada com AES-256-GCM no backend (`CHAVE_CRIPTO`) e nunca chega ao navegador.
3. A `SUPABASE_SERVICE_ROLE_KEY` existe só no backend.
4. Cadastro e recuperação de senha têm captcha (Cloudflare Turnstile) e limite de tentativas.

## 5. Estrutura

```
BeAgua/
├── frontend/   # React + Vite + Leaflet
│   └── src/ (assets, components, hooks, pages, relatorio, services)
└── backend/    # Node + Express
    ├── src/ (config, controllers, middleware, routes, services)
    └── supabase/schema.sql   # tabela de usuários e bucket de fotos
```

## 6. Deploy (Render, serviço único)

O backend serve a API em `/api` e o site compilado (`frontend/dist`), então basta um serviço.

1. **Language:** Node
2. **Build Command:** `cd frontend && npm install --include=dev && npm run build && cd ../backend && npm install`
3. **Start Command:** `cd backend && npm start`
4. **Variáveis de ambiente:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CHAVE_CRIPTO`, `TURNSTILE_SECRET`, `VITE_TURNSTILE_SITE_KEY` e `NODE_ENV=production`.

A `VITE_TURNSTILE_SITE_KEY` entra no build do frontend, então alterá-la exige novo deploy. Adicione o domínio do Render aos hostnames do widget no Cloudflare Turnstile.

> Nunca comite o `.env`. Ele está no `.gitignore`.

## 7. Fontes dos dados

1. [Programa Adote um Jardim de Chuva](https://dados.pbh.gov.br/dataset/programa-adote-um-jardim-de-chuva)
2. [Rede de Microdrenagem](https://dados.pbh.gov.br/dataset/rede-microdrenagem)
3. [Curso d'água](https://dados.pbh.gov.br/dataset/curso-dagua2)
4. Mapa base: © contribuidores do [OpenStreetMap](https://www.openstreetmap.org/copyright)
