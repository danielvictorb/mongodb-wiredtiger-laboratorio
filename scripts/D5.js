const check=require('node:assert/strict');
const c=db.getSiblingDB("lab").amplificacao;
c.insertMany(Array.from({length:10000},(_,i)=>({_id:i,sensor:"A"+(i%200),temp:20+i%12})));
function medir(){
  check.equal(db.adminCommand({fsync:1}).ok,1);
  const s=c.stats();
  return {bson:s.size,colecao:s.storageSize,indices:s.totalIndexSize,
    M:(s.storageSize+s.totalIndexSize)/s.size};
}
const filtro={sensor:"A123"};
function consulta(){
  const s=c.find(filtro).explain("executionStats").executionStats;
  return {retorno:s.nReturned,documentos:s.totalDocsExamined,chaves:s.totalKeysExamined};
}
const antes={espaco:medir(),consulta:consulta()};
c.createIndex({sensor:1});
printjson({antes,depois:{espaco:medir(),consulta:consulta()}});
