import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const schema=readFileSync(new URL('../community/schema.sql',import.meta.url),'utf8');
export function testDatabase(){
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(schema);
  function prepare(sql,values=[]){
    const stmt=db.prepare(sql);
    function execute(){
      const results=stmt.all(...values);
      const changes=/^\s*SELECT\b/i.test(sql)?0:db.prepare('SELECT changes() AS n').get().n;
      return {success:true,results,meta:{changes}};
    }
    return {
      bind:(...params)=>prepare(sql,params),
      async first(key){const row=stmt.get(...values);return key?row?.[key]??null:row??null;},
      async all(){return execute();},
      async run(){return execute();}
    };
  }
  const BOARD={
    prepare,
    async batch(queries){
      db.exec('BEGIN');
      try{
        const result=[];
        for(const query of queries)result.push(await query.run());
        db.exec('COMMIT');
        return result;
      }catch(e){db.exec('ROLLBACK');throw e;}
    }
  };
  const allow=()=>({limit:async()=>({success:true})});
  const env={BOARD,READ_LIMIT:allow(),SEND_LIMIT:allow(),REPORT_LIMIT:allow()};
  return {db,env};
}
