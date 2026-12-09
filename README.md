# Gnomês

O Correio dos Gnomos é uma página em português para escrever e decifrar bilhetes com o alfabeto gnomoso, inspirada em *O Diário de Tarefas Gnomosas*.

- Escreva uma mensagem e compartilhe o bilhete em PNG pelo menu do aparelho ou baixe a imagem para anexar em outro app.
- Tire uma foto, escolha um arquivo ou cole uma imagem copiada, recorte a parte escrita e revise as letras que deram dúvida. A leitura da imagem acontece no próprio aparelho.
- Use o botão **Falar** para ditar uma mensagem. No iPhone e no iPad, use o microfone do teclado depois de tocar em **Falar**. Em outros aparelhos, o reconhecimento oferecido pelo navegador pode precisar de internet.

## Abrir o projeto

A página é estática. Para testá-la localmente, execute na raiz do repositório:

```sh
python3 -m http.server 3000
```

Acesse [localhost:3000](http://localhost:3000) no navegador. O arquivo [Correio dos Gnomos.html](offline/Correio%20dos%20Gnomos.html) reúne a página, a fonte e a ilustração em um único arquivo que também pode ser aberto diretamente no navegador. Para o ditado, valem os recursos de voz disponíveis no aparelho.

A fonte Amatic SC acompanha sua [licença SIL Open Font License](amatic-OFL.txt).
