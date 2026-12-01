const check=require('node:assert/strict');
const lab = db.getSiblingDB("lab");
const c = lab.leituras;
c.insertOne({_id:1, sensor:"A320", hora:ISODate("2026-01-01T10:00:00Z"), temp:27.9});
const s = c.stats();
printjson({versao:db.version(), engine:db.serverStatus().storageEngine.name,
  documento:c.findOne(), bytesBSON:s.size, arquivoIdentificadoPor:s.wiredTiger.uri,
  pagina:s.wiredTiger["btree"]["maximum leaf page size"]});
