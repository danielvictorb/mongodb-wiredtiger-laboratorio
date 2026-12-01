const check=require('node:assert/strict');
const c=db.getSiblingDB("lab").leituras;
const a=db.getMongo().startSession(), b=db.getMongo().startSession();
const ca=a.getDatabase("lab").leituras, cb=b.getDatabase("lab").leituras;
const snapshot={readConcern:{level:"snapshot"}};
b.startTransaction(snapshot);
const inicial=cb.findOne({_id:1}).temp;
a.startTransaction(snapshot);
ca.updateOne({_id:1},{$set:{temp:28.4}});
const antesCommit=c.findOne({_id:1}).temp;
a.commitTransaction();
check.equal(db.adminCommand({fsync:1}).ok,1);
printjson({insercoesHistoricasNaColecao:c.stats().wiredTiger.cache["history store table insert calls"]});
const aindaAntiga=cb.findOne({_id:1}).temp;
b.commitTransaction();
const atual=c.findOne({_id:1}).temp;
check.deepEqual([inicial,antesCommit,aindaAntiga,atual],[27.9,27.9,27.9,28.4]);
printjson({inicial,antesCommit,snapshotBAposCommit:aindaAntiga,novaLeitura:atual});
a.startTransaction(snapshot);
ca.updateOne({_id:1},{$inc:{temp:1}});
b.startTransaction(snapshot);
let conflito;
try { cb.updateOne({_id:1},{$inc:{temp:1}}); }
catch(e) { conflito={codigo:e.code,nome:e.codeName}; }
check.deepEqual(conflito?.codigo,112);
a.commitTransaction();
printjson({segundoEscritor:conflito,temperaturaFinal:c.findOne().temp});
a.endSession(); b.endSession();
