# BeAgua

Aplicação web para explorar os **jardins de chuva** de Belo Horizonte e encontrar bons locais para novos jardins, cruzando a **rede de microdrenagem**, os **cursos d'água** e os **bairros**. Os dados são abertos, publicados pela Prefeitura de Belo Horizonte (PBH) no [Portal de Dados Abertos](https://dados.pbh.gov.br).

## Quickstart

1. Abra o link do deploy (o plano grátis do Render "dorme" quando fica parado, então a primeira abertura pode levar cerca de 1 minuto).
2. Entre com a conta de teste:

   | Campo | Valor |
   |---|---|
   | Usuário | `teste` |
   | Senha | `1224teste` |

   ![Tela de login](docs/img/01-login.webp)

3. No menu, abra **Mapa** e explore as camadas.
4. Para gerar um relatório com IA, cadastre uma chave gratuita do Google Gemini em **Configurações → Chave de IA** (veja [Geração de relatório com IA](#geração-de-relatório-com-ia)).

Também é possível criar a própria conta na aba **Criar conta** (usuário, e-mail, senha com no mínimo 8 caracteres, letra e número, e foto opcional). O cadastro tem captcha.

![Tela de criar conta, com o captcha](docs/img/02-criar-conta.webp)

## Funcionalidades

### Home
Tela inicial do programa **Adote um Jardim de Chuva**, de Belo Horizonte. Ela traz:

- **Números do programa:** total de locais, quantos estão disponíveis para adoção e quantos estão indisponíveis.
- **O que é um jardim de chuva:** explicação curta, com ilustração e link "Saiba mais em Informações".
- **Atalhos** para as três áreas do app: **Mapa**, **Informações** e **Configurações**.

O cabeçalho azul, com as mesmas áreas e o avatar da conta, aparece em todas as páginas.

![Tela inicial (Menu)](docs/img/03-home.webp)

O layout é **responsivo**: no celular o cabeçalho mostra só os ícones, os números ficam lado a lado e o bloco "O que é um jardim de chuva?" empilha a imagem sobre o texto.

<img src="docs/img/04-home-mobile.webp" alt="Tela inicial no celular" width="320">

*A mesma tela em um celular (iPhone 16 Pro Max, 440 px de largura).*

### Mapa
O mapa (Leaflet, com base do OpenStreetMap) fica no centro, e dois painéis recolhíveis ficam sobre ele.

#### Camadas e locais
![Mapa com as camadas ligadas e o painel Camadas e locais](docs/img/05-mapa-camadas.webp)

- **Jardins de chuva:** cada jardim aparece como um **marcador** (pin) colorido pela disponibilidade (verde: disponível; vermelho: indisponível). O interruptor **Mostrar apenas disponíveis** esconde os indisponíveis.
- **Rede de microdrenagem** (linhas laranja): interruptor **Mostrar rede de microdrenagem** (ligado por padrão). Ao clicar num trecho, ele é destacado em vermelho e o popup mostra seus dados, com botão para a página de Informações.
- **Cursos d'água** (linhas azuis): interruptor **Mostrar cursos d'água** (ligado por padrão). Funciona como a rede: o curso inteiro é destacado ao clicar. Trechos de canal revestido não exibem APP.
- **Lista de locais:** um menu com os jardins filtrados, para selecionar um deles e o mapa ir até ele. Ao clicar em um jardim, o popup mostra endereço, número (#), bairro e regional, área em m² e disponibilidade, com os botões **Informações** (abre a página de apoio daquele jardim) e **Gerar relatório com IA**.

![Popup de um jardim de chuva](docs/img/06-popup-jardim.webp)

#### Modo de análise
Painel separado, com o interruptor **Ligar modo de análise**. Há dois tipos:

![Modo de análise ligado, com o bairro Serra analisado](docs/img/07-modo-analise.webp)

- **Análise do meu bairro:** escolha um bairro e clique em **Analisar com IA**. O mapa esmaece o resto da cidade, contorna o bairro com uma linha tracejada roxa e mostra **pontos roxos** com sugestões de novos jardins dentro dele (no exemplo, "8 pontos sugeridos para vistoria em Serra").
- **Análise do meu endereço:** informe um **CEP** e use **Selecionar local**. O app acha a posição aproximada e coloca um marcador amarelo, com o aviso "Arraste até o local exato". Arraste o marcador até o ponto certo e use **Confirmar** (ou **Apagar** para recomeçar). Depois de confirmado, a análise considera o círculo de **1 km** ao redor. O marcador serve só para calcular o raio. O CEP é consultado no ViaCEP e no OpenStreetMap apenas para achar a posição e não é guardado.

![Análise por endereço: CEP, marcador amarelo e botões Confirmar e Apagar](docs/img/09-analise-endereco.webp)

Ao clicar em um ponto roxo, o popup mostra:
- **Prioridade:** *Adequado* (verde), *Necessário* (amarelo) ou *Urgente* (vermelho). Urgente ocorre quando há um **encontro de córregos sem microdrenagem** no local.
- **Nota** de 0 a 100 e quantos critérios foram atendidos.
- **Critérios** recolhíveis, cada um com sua explicação: proximidade de **curso d'água**, **ausência ou interrupção da microdrenagem**, **encontro de córregos** e **distância de jardins já existentes**.
- Botões **Informações** (explica o ponto na página de apoio) e **Gerar relatório com IA**.

![Popup de um ponto sugerido, com prioridade Urgente e critérios](docs/img/08-popup-prioridade.webp)

Locais com microdrenagem interrompida ou ausente, principalmente perto de cursos d'água, pontuam mais.

**Sem chave de IA** a análise funciona do mesmo jeito: o app avisa ("Você ainda não inseriu sua chave de IA") e as justificativas saem em **texto automático**. Com a chave cadastrada em Configurações, a IA escreve as justificativas.

### Geração de relatório com IA
Ao clicar em um ponto roxo (ou em um jardim existente), use o botão de relatório. O app:

1. Calcula os números no servidor: critérios, prioridade, rede e cursos em volta, jardins próximos.
2. Pede à IA um texto de análise com base nesses dados. A IA **só escreve o texto**, e todos os números vêm do cálculo do BeAgua.
3. Monta e baixa um **PDF** com: mapa do entorno (raio de 1 km), prioridade e critérios com explicações, entorno, análise escrita pela IA e as fontes oficiais.

A IA usa a **sua própria chave** (Google Gemini, gratuita em [aistudio.google.com/apikey](https://aistudio.google.com/apikey)), cadastrada em Configurações. A chave é guardada **cifrada** no servidor e nunca chega ao navegador. Sem chave, o relatório não é gerado.

### Caso real: um alagamento no mesmo local que o BeAgua apontou
Ao usar a **análise por endereço** no CEP **30380-110** (região da Rua Tenente Renato César, no Cidade Jardim, em Belo Horizonte), o BeAgua apontou 8 pontos sugeridos num raio de 1 km. O **ponto #1** recebeu:

- **Prioridade Urgente**, ou seja, um encontro de córregos próximo e sem microdrenagem no local;
- **Nota 100/100**, com **4 de 4 critérios atendidos**.

![Análise do CEP 30380-110: ponto #1 com prioridade Urgente, nota 100/100 e 4 de 4 critérios](docs/img/10-caso-real-analise.webp)

Essa mesma região já sofreu um **alagamento real**, registrado na foto abaixo, com a água marrom tomando a rua e os carros ilhados.

![Alagamento real na região apontada pelo BeAgua](docs/img/11-caso-real-enchente.webp)

*Foto: registro de uma enchente real no local. Fonte e data: a preencher.*

> **Como ler este caso:** ele mostra que os critérios do BeAgua (cursos d'água, ausência de microdrenagem e encontro de córregos) apontam para um ponto onde já houve problema de drenagem. É um exemplo ilustrativo, e não uma validação estatística. A análise continua sendo apenas um indicativo para vistoria, e não substitui estudo técnico.

### Informações
Página de apoio que explica os dados do mapa, com imagens e textos:
- **Jardins de chuva** e o **regulamento do programa** (resumo do Decreto nº 18.706/2024, com link para o texto oficial): quem pode adotar, o que o adotante assume (limpeza, rega, poda, controle de pragas, reposição de mudas e adubação), além da situação e da disponibilidade de cada jardim.
- **Rede de microdrenagem:** materiais, seção e diâmetro, comprimento.
- **Cursos d'água:** classificação hidrológica, tipo de canal, APP, Código Florestal e extensão.
- **Análise com IA:** qual IA é usada, como os pontos são escolhidos, prioridade e nota, e os limites da análise.

![Página Informações: regulamento do programa Adote um Jardim de Chuva](docs/img/12-informacoes.webp)

Ao abrir a partir de um popup do mapa, a página mostra o item selecionado no topo ("Você abriu o trecho #…", "…o curso d'água #…", "…o jardim #…", "…o possível jardim #…").

### Configurações
- **Conta do usuário:** foto de perfil (sem foto, mostra a inicial num círculo amarelo), nome de usuário e e-mail. O botão **Sair da conta** encerra a sessão.
- **Chave de IA:** cole a sua chave do Google Gemini (gratuita, sem ativar cobrança) e use **Salvar chave** ou **Testar chave**; depois de salva, dá para removê-la. A chave é guardada **cifrada** no servidor e nunca volta ao navegador: depois de salva, só aparecem os 4 últimos caracteres. Sem chave, o app usa texto automático na análise.
- **Dados:** botão **Atualizar dados** baixa de novo os arquivos da PBH, e a lista mostra os arquivos já baixados (por exemplo, bairros populares, cursos d'água, rede e jardins), com tamanho e data.

![Configurações: chave de IA e dados baixados](docs/img/13-configuracoes.webp)

## Segurança
- Só usuários autenticados usam o app (Supabase Auth). Senha, e-mail e perfil ficam no Supabase.
- A chave de IA é cifrada com AES-256-GCM no backend (`CHAVE_CRIPTO`).
- A `SUPABASE_SERVICE_ROLE_KEY` existe só no backend. O frontend nunca a recebe.
- Cadastro e recuperação de senha têm captcha (Cloudflare Turnstile) e limite de tentativas.

## Estrutura

```
BeAgua/
├── frontend/   # React + Vite + Leaflet
│   └── src/ (assets, components, hooks, pages, relatorio, services)
└── backend/    # Node + Express
    ├── src/ (config, controllers, middleware, routes, services)
    └── supabase/schema.sql   # tabela de usuários e bucket de fotos
```

## Rodando localmente

Pré-requisitos: Node 20+ e um projeto no [Supabase](https://supabase.com).

1. No Supabase, rode `backend/supabase/schema.sql` no **SQL Editor**.
2. Copie `backend/.env.example` para `backend/.env` e preencha:
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CHAVE_CRIPTO`, `TURNSTILE_SECRET`.
   Gere a `CHAVE_CRIPTO` com:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
3. Instale e rode:
   ```powershell
   cd backend; npm install; npm run dev     # http://localhost:3001
   cd frontend; npm install; npm run dev    # http://localhost:5173
   ```

Para desenvolver sem criar conta no Cloudflare, use a secret de teste `1x0000000000000000000000000000000AA` no backend. O frontend já usa a site key de teste por padrão.

## Deploy (Render, serviço único)

O backend serve a API em `/api` e também o site compilado (`frontend/dist`), então basta um serviço.

- **Language:** Node
- **Build Command:** `cd frontend && npm install --include=dev && npm run build && cd ../backend && npm install`
- **Start Command:** `cd backend && npm start`
- **Variáveis de ambiente:**
  `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CHAVE_CRIPTO`, `TURNSTILE_SECRET`, `VITE_TURNSTILE_SITE_KEY` e `NODE_ENV=production`.

A `VITE_TURNSTILE_SITE_KEY` entra no frontend na hora do build, então após alterá-la é preciso um novo deploy. Adicione o domínio do Render aos hostnames do widget no Cloudflare Turnstile.

> Nunca comite o `.env`. Ele está no `.gitignore`.

## Fontes dos dados
- [Programa Adote um Jardim de Chuva](https://dados.pbh.gov.br/dataset/programa-adote-um-jardim-de-chuva)
- [Rede de Microdrenagem](https://dados.pbh.gov.br/dataset/rede-microdrenagem)
- [Curso d'água](https://dados.pbh.gov.br/dataset/curso-dagua2)
- Mapa base: © contribuidores do [OpenStreetMap](https://www.openstreetmap.org/copyright)
