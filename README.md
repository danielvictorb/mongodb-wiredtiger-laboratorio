# MongoDB por dentro

**Daniel Victor Carneiro Brandão da Costa**  
Big Data (GDCOC0098) · UFPB · 2026.2

Seis experimentos acompanham uma leitura de temperatura desde o documento BSON até o índice de uma série temporal.

**[Ler o relatório em PDF](relatorio/relatorio.pdf)** · [Versão em Markdown](relatorio/relatorio.md)

| Experimento | Roteiro | Registro da execução |
|---|---|---|
| D1 · Documento e estrutura física | [D1.js](scripts/D1.js) | [D1.txt](saidas/D1.txt) |
| D2 · Journal, SIGKILL e recuperação | [D2.js](scripts/D2.js) e [orquestração](scripts/executar.sh) | [D2.txt](saidas/D2.txt) |
| D3 · Snapshots e conflito de escrita | [D3.js](scripts/D3.js) | [D3.txt](saidas/D3.txt) |
| D4 · Blocos reutilizáveis após exclusão | [D4.js](scripts/D4.js) | [D4.txt](saidas/D4.txt) |
| D5 · Espaço por byte BSON e seletividade | [D5.js](scripts/D5.js) | [D5.txt](saidas/D5.txt) |
| D6 · Índice físico de uma série temporal | [D6.js](scripts/D6.js) | [D6.txt](saidas/D6.txt) |

## Reproduzir do zero

Com Bash, Docker em execução e o plugin Compose v2 disponíveis, execute:

```sh
git clone https://github.com/danielvictorb/mongodb-wiredtiger-laboratorio.git
cd mongodb-wiredtiger-laboratorio
./scripts/executar.sh
```

O script cria um projeto Compose e um volume exclusivos, inicia o replica set, executa os testes e grava os resultados em `saidas/`, substituindo os arquivos da execução anterior. Ao encerrar, remove o volume e o contêiner desse projeto. O cliente mongosh roda dentro do contêiner. A primeira execução precisa de internet para baixar a imagem. IDs, timestamps, alocações físicas e contadores de journal podem variar.

O relatório descreve a execução arquivada no Git. O laboratório usa dados sintéticos e a imagem MongoDB Community 8.0.16.
