const check=require('node:assert/strict');
const lab=db.getSiblingDB("lab");
check.equal(lab.createCollection("serie",{timeseries:{timeField:"hora",metaField:"sensor",granularity:"minutes"}}).ok,1);
const c=lab.serie, buckets=lab.getCollection("system.buckets.serie");
const hora=ISODate("2026-01-01T10:00:00Z");
c.insertOne({sensor:"A320",hora,temp:27.9},{writeConcern:{w:"majority",j:true}});
const lida=c.find({sensor:"A320",hora}).hint("sensor_1_hora_1").next();
check.deepEqual(lida.temp,27.9);
const b=buckets.findOne();
printjson({leituraImediata:lida, indicesLogicos:c.getIndexes(), indicesFisicos:buckets.getIndexes(),
  bucket:{meta:b.meta,control:b.control,colunas:Object.keys(b.data)},uri:buckets.stats().wiredTiger.uri});
