# Jogo de navegador

## O jogo (preenchido pelo Iago)

- **Ideia em uma frase:** aventura de plataforma em que Guilherme ou Iuri junta itens em casa para ir resgatar o Nicolas do Papai Urso
- **Controles:** A/D ou setas movem, Espaço pula, E interage, Tab abre a mochila, Esc pausa/fecha
- **Como ganha ou pontua:** pega a mochila, o Bally e o item especial (ukulele ou chapéu) e sai de casa
- **Como perde:** a definir com o dono do projeto; hoje não há derrota (os corações aparecem, mas nada tira vida)
- **Visual:** pixel art com cenários em imagem

Se algum campo ainda estiver com [PREENCHER], pergunte antes de escrever código. Não invente a resposta.

## Escopo da versão 1

Entra:
- Uma tela inicial, uma tela de jogo e uma tela de fim com opção de reiniciar
- Uma única fase ou modo
- Pontuação na tela

Fica fora até eu pedir: som, ranking, login, multiplayer, loja, várias fases, versão mobile, animações decorativas.

Ideias novas vão para `IDEIAS.md`, uma linha cada. Não as implemente.

## Tecnologia

- HTML, CSS e JavaScript puro, com Canvas 2D e módulos ES
- Sem framework, sem TypeScript, sem etapa de build, sem dependências npm
- Gráficos desenhados por código; não baixe nem referencie imagens externas
- Para trocar qualquer item desta lista, pergunte antes

## Estrutura

```
index.html        página e canvas
style.css
package.json      só com "type": "module", sem dependências
src/main.js       inicialização e loop
src/estado.js     estado e regras do jogo (sem DOM nem canvas)
src/render.js     desenha o estado, nunca o altera
src/input.js      teclado e mouse
src/config.js     velocidades, tamanhos, cores e demais números ajustáveis
test/             testes das regras de src/estado.js
```

Crie outro arquivo só quando um destes ficar difícil de ler.

## Regras de código

- Movimento sempre multiplicado pelo delta time, em segundos. Limite o delta a 0,05 para o jogo não dar saltos quando a aba volta do segundo plano.
- Um único `requestAnimationFrame` ativo. Reiniciar a partida não pode criar um segundo loop.
- Números de ajuste ficam em `src/config.js`, não espalhados pelo código.
- Aleatoriedade entra em `estado.js` como parâmetro, para os testes serem previsíveis.
- Nomes e comentários em português. Comente o motivo, não o que a linha já diz.

## Como trabalhar

1. Faça uma mudança por vez, e só a que foi pedida. Não refatore nem "melhore" código vizinho; se vir um problema, avise.
2. Se a mudança mexer em mais de 3 arquivos ou alterar uma regra do jogo, mostre um plano de até 5 linhas e espere meu ok.
3. Se o pedido tiver duas interpretações que levam a jogos diferentes, pergunte. Se for detalhe fácil de mudar depois, escolha o mais simples e diga o que escolheu.
4. Ao corrigir um bug, encontre a causa antes de editar. Se duas tentativas falharem, pare e me conte o que descobriu.
5. Mantenha o jogo jogável ao fim de cada etapa.

## Ordem de construção

1. Canvas na tela com o loop rodando
2. Jogador se movendo
3. Obstáculo ou inimigo, com colisão
4. Pontuação e fim de jogo
5. Tela inicial e reinício
6. Ajuste de dificuldade e visual

Pare ao fim de cada etapa para eu testar.

## Verificação

- Rodar o jogo: `python -m http.server 8000` e abrir http://localhost:8000 (módulos ES não carregam abrindo o arquivo direto)
- Rodar os testes: `node --test`

Antes de dizer que terminou:
- Rode os testes. Regra nova em `estado.js` precisa de teste.
- Se tiver acesso a um navegador, abra o jogo e confira se o console está sem erros.
- Se não conseguiu testar algo, diga o quê. Não afirme que funciona.

Termine com: o que mudou, o que foi testado e o que eu devo conferir jogando.
