# MongoDB por dentro

GDCOC0098 · Big Data · Centro de Informática, UFPB · 1 de dezembro de 2026

## D1 · Onde ficam os 27,9 °C do sensor A320?

Às 10h UTC, o sensor A320 registra 27,9 °C. Na coleção comum lab.leituras, essa observação ocupa 59 bytes de BSON. A consulta devolve um documento com identificador, sensor, data e temperatura. O identificador permite acompanhar o mesmo registro quando dois clientes passam a lê-lo e alterá-lo em D3.

```
_id: 1
sensor: 'A320'
hora: ISODate('2026-01-01T10:00:00.000Z')
temp: 27.9
```

As estatísticas da coleção identificaram a tabela interna collection-38-9349477133835736504 e um limite de 32.768 bytes para suas páginas folha. O WiredTiger organiza os registros em uma árvore e pode acomodar vários documentos em uma página. Os 59 bytes medem o documento lógico. O limite de página descreve a configuração da árvore e não permite deduzir quantos bytes de disco essa leitura isolada consumiu.

## Como o experimento foi montado

A execução usou MongoDB Community 8.0.16 com WiredTiger, em um replica set de um único nó. O Docker Compose fornece um volume novo a cada rodada. O cache do WiredTiger foi configurado em 0,25 GiB e a janela mínima de histórico em zero segundos para tornar a reutilização observável em uma carga curta. Um snapshot ativo ainda pode exigir uma versão antiga.

Os dados são sintéticos. As consultas usam o primário local. O desenho permite matar e reiniciar o processo sobre os mesmos arquivos, observar transações e repetir cada medição. Ele não exercita failover entre máquinas.

Evidência: saidas/D1.txt. Reprodução completa: ./scripts/executar.sh.

---

# D2 · O que sobrevive à queda do processo?

A coleção lab.durabilidade foi criada e sincronizada antes da carga. Em seguida, uma inserção em lote gravou 5.000 documentos com identificadores de 0 a 4.999. A política de confirmação foi w: "majority" e j: true. Neste replica set de um membro, o próprio primário forma a maioria. A opção de journal exige persistência do registro de escrita antes da confirmação.

```
log bytes written antes     104.960 B
log bytes written depois    244.608 B
crescimento                 139.648 B
```

A diferença mede os bytes contabilizados pelo journal do processo durante o intervalo. Esse contador captura atividade do servidor e evita depender do comprimento aparente dos arquivos, que podem estar pré-alocados. Ele não isola o custo de uma inserção individual.

## Falha e recuperação

Imediatamente após a carga, o roteiro enviou SIGKILL ao contêiner. O código de saída foi 137. O mesmo serviço iniciou novamente sobre o volume anterior. Dois trechos do log situam a recuperação antes da consulta de verificação:

```
Detected unclean shutdown - Lock file is not empty
Recovering log 1 through 2
```

O checkpoint fornece uma imagem consistente dos arquivos. Na partida após a falha, o WiredTiger usa o journal para reaplicar operações necessárias a partir dessa base. O oplog do replica set tem outra função: registra operações para a replicação. Aqui, o componente observado na recuperação local foi o WiredTiger.

Após o nó assumir como primário, a contagem retornou 5.000. Uma leitura independente de _id 4999 devolveu a marca "confirmada". A execução comprova a recuperação do conjunto contado após uma queda abrupta do processo, mantendo o disco disponível.

Evidência: saidas/D2.txt contém contadores, código de saída, mensagens originais de recuperação e consulta final.

---

# D3 e D4 · Quando uma versão pode desaparecer?

## D3 · Duas sessões sobre a mesma leitura

B abriu uma transação com readConcern "snapshot" e leu 27,9. A alterou a temperatura para 28,4 em outra transação. Antes do commit de A, uma consulta externa ainda encontrou 27,9. Depois do commit, o roteiro forçou uma sincronização e repetiu a leitura de B dentro do snapshot original.

```
B abre snapshot e lê                         27,9
A confirma 28,4; B repete a leitura          27,9
B encerra o snapshot; nova consulta          28,4
```

O MVCC preserva o valor visível no instante de leitura. Versões podem permanecer na cadeia de atualizações da página em cache. Quando a página é reconciliada, uma versão antiga ainda necessária pode ir para o arquivo WiredTigerHS.wt. Nesta coleção, que continha apenas a leitura de A320, o contador de inserções no history store marcou 1 após a sincronização.

Em um segundo teste, A e B tentaram somar um grau ao mesmo documento. A manteve sua escrita aberta enquanto B tentou escrever. B recebeu WriteConflict (112). Após o commit de A, a temperatura foi 29,4. Apenas um incremento foi aplicado.

## D4 · Como o espaço volta a ficar disponível

Em uma coleção separada, o roteiro inseriu 8.000 documentos, excluiu 7.500 e sincronizou os dados. O contador do gerenciador de blocos permite distinguir documentos visíveis, tamanho físico alocado e bytes que o motor já pode reaproveitar.

```
                      Documentos    Arquivo (B)    Reutilizáveis (B)
Carga completa             8.000      1.921.024                    0
Após exclusão e sync         500      2.068.480            1.916.928
```

Na reconciliação, o WiredTiger escreve novas imagens de páginas. À medida que os checkpoints deixam de precisar dos blocos anteriores, o gerenciador pode disponibilizá-los para outras escritas. Assim, o espaço reutilizável cresceu mesmo com aumento no tamanho do arquivo. A medição acompanha blocos da coleção; ela não conta versões descartadas do history store.

Evidências: saidas/D3.txt e saidas/D4.txt.

---

# D5 · Quanto espaço custa evitar uma varredura?

A carga tem 10.000 documentos distribuídos igualmente entre 200 sensores. A consulta procura A123 e devolve 50 documentos. O mesmo filtro foi executado antes e depois da criação de um índice em sensor. A amplificação de espaço M usa o tamanho alocado à coleção e a seus índices, dividido pelo total lógico de BSON.

```
                                Apenas _id       _id e sensor
BSON lógico (B)                    404.500            404.500
Coleção alocada (B)                139.264            139.264
Índices alocados (B)               114.688            204.800
M (coleção + índices) / BSON         0,628              0,851
Documentos examinados               10.000                 50
Chaves examinadas                        0                 50
Documentos devolvidos                   50                 50
```

O índice adicional custou 90.112 bytes alocados. Para a mesma resposta, a consulta passou de 200 documentos examinados por resultado para um. Os contadores de execução mostram trabalho lógico: um documento examinado pode estar em cache e sua leitura não equivale a uma operação física de disco.

## Posição no triângulo RUM

O índice deslocou esta carga na direção de R, leitura barata, com um custo mensurado em M, espaço. Mesmo com dois índices, M ficou abaixo de 1: o denominador é BSON descomprimido e os dados têm valores repetidos que favorecem a compressão. O numerador cobre apenas a coleção e seus índices. Journal, oplog e arquivos globais ficam fora dessa razão.

O terceiro vértice, U, representa o custo de atualização. Inserir um documento passa a exigir manutenção de outra árvore de índice; alterar o sensor também muda sua chave nessa árvore. A reconciliação pode regravar páginas afetadas. Isso fundamenta o custo de escrita previsto pela aula. D5 quantificou espaço e trabalho lógico de leitura; a amplificação física de escrita por atualização permanece sem medição.

Evidência: saidas/D5.txt reúne collStats e os campos de executionStats usados na comparação.

---

# D6 · O índice pertence ao bucket

Uma segunda representação da mesma leitura usa uma coleção de séries temporais. O campo hora registra o instante e sensor identifica a série. Ao gravar a medição, o MongoDB agrupa os valores de uma mesma série e de um intervalo próximo na coleção interna lab.system.buckets.serie.

```
Índice lógico     sensor, hora
Índice físico     meta, control.min.hora, control.max.hora
Bucket lido       meta = A320; control.count = 1
Colunas em data   hora, temp, _id
```

O índice físico permite selecionar buckets pelo sensor e pelos limites de tempo; as medições do bucket fornecem o resultado individual. Na captura, os limites mínimo e máximo de temperatura coincidiram em 27,9 porque só havia uma medição. O catálogo físico mostrou as três chaves do índice sob o mesmo nome lógico sensor_1_hora_1.

## Teste de visibilidade imediata

O comando seguinte à confirmação da inserção consultou A320 às 10h no primário e exigiu o uso de sensor_1_hora_1 por meio de hint. A consulta retornou 27,9 na primeira tentativa. Forçar o índice torna o teste mais informativo: uma varredura integral também poderia localizar o documento, mesmo sem demonstrar que a entrada de índice estava disponível.

O resultado vincula a medição e a atualização do índice de buckets à mesma escrita local. O teste estabelece visibilidade nesse primário após a confirmação. Atraso de replicação e propagação para índices externos de busca são questões distintas.

Evidência: saidas/D6.txt contém o retorno imediato, os dois catálogos de índice e os campos físicos do bucket.

## Referências

Material da disciplina. Anatomia de Data Engines, seções 1, 3, 6, 8 e 12. GDCOC0098, UFPB.

[MongoDB Manual · WiredTiger Storage Engine](https://www.mongodb.com/docs/manual/core/wiredtiger/)

[WiredTiger Architecture Guide · History Store](https://source.wiredtiger.com/develop/arch-hs.html)

[MongoDB Manual · Time Series Indexes](https://www.mongodb.com/docs/manual/core/timeseries/timeseries-index/)
