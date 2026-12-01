const check=require('node:assert/strict');
const c=db.getSiblingDB("lab").limpeza;
const estado=()=>{
  check.equal(db.adminCommand({fsync:1}).ok,1);
  const s=c.stats();
  return {documentos:s.count,arquivo:s.storageSize,bytesReutilizaveis:Number(s.wiredTiger["block-manager"]["file bytes available for reuse"])};
};
const lote=()=>{for(let i=0;i<16;i++){
  c.insertMany(Array.from({length:500},(_,j)=>({_id:i*500+j,carga:Array.from({length:12},()=>UUID().toString()).join("")})));
}};
lote();
const cheio=estado();
c.deleteMany({_id:{$gte:500}});
const aposExclusao=estado();
printjson({cheio,aposExclusao});
let depois=aposExclusao;
for(let i=0;i<90 && depois.bytesReutilizaveis <= cheio.bytesReutilizaveis;i++){
  sleep(1000);
  c.updateOne({_id:0},{$inc:{rodada:1}});
  depois=estado();
}
printjson({aposCheckpoints:depois});
check.deepEqual(depois.documentos,500);
check.ok(depois.bytesReutilizaveis > cheio.bytesReutilizaveis);
