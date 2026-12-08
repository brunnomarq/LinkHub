# LinkHub

Aplicativo web em português para criar, personalizar e publicar páginas de links.

## Executar no computador

1. Extraia o arquivo ZIP.
2. Abra um terminal na pasta que contém `package.json`.
3. Com Node.js 24 ou superior, execute `node scripts/local.mjs`.
4. Abra [http://localhost:4173](http://localhost:4173).

O projeto usa apenas módulos integrados ao Node.js. A base SQLite fica em `.linkhub/data.sqlite`. Preserve esse arquivo para manter seus dados. Na primeira abertura, o painel inclui três páginas de exemplo que podem ser editadas ou excluídas.

## Usar o editor

Crie uma página, escolha o endereço e adicione seus links. Você pode reorganizar os itens pelos botões de posição e definir quais aparecem na página publicada. A prévia tem modos para celular e computador. Use **Salvar rascunho** para guardar alterações e **Publicar** para atualizar a versão que os visitantes veem. Se você mudar o endereço, o anterior deixa de funcionar após a publicação da mudança.

Páginas publicadas ficam em `/p/<endereço>`. A URL com `localhost` funciona neste computador enquanto o servidor estiver aberto. Para acesso pela internet, o LinkHub precisa estar hospedado em uma origem HTTPS acessível ao público.

## Hospedagem

**ChatGPT Sites.** O código inclui um Cloudflare Worker com banco D1. `node scripts/build.mjs` gera `dist/server/index.js`. O arquivo `.openai/hosting.json` descreve o Site e aponta para o vínculo `DB`. A publicação inclui a migração SQL de `drizzle/`. O painel usa a identidade autenticada fornecida pelo Sites para isolar os dados de cada proprietário. A disponibilidade de `/p/` para visitantes depende do público do Site.

**Servidor próprio.** O servidor Node.js pode rodar atrás de um proxy HTTPS com `LINKHUB_ORIGIN` definido para a origem pública e `LINKHUB_PASSWORD` definido no ambiente. Com senha, o usuário `admin` acessa o painel e visitantes podem acessar as páginas publicadas sem credenciais. Por padrão o servidor escuta em loopback. `PORT` altera a porta e `LINKHUB_HOST` altera a interface, se necessário. Use armazenamento persistente para a base SQLite.

