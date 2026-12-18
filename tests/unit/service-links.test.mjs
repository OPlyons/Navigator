import test from 'node:test';
import assert from 'node:assert/strict';
import {linkServices} from '../../scripts/build-whats-on.mjs';

test('only explicit service IDs link, with the last usable cutoff in London time',()=>{
  const service={id:'one',name:'Community group'};
  const directory={resources:[service,{...service,id:'two'},{...service,id:'three',lastChecked:'2026-04-01',lastUnconfirmedOn:'2026-04-02'}]};
  const base={resourceId:'one',checked:'2026-04-01',dates:['2026-04-08'],start:'15:30'};
  const events=[
    {...base,dates:['2026-04-08','2026-04-11'],cancelled:['2026-04-11']},
    {...base,dates:['2026-04-09'],deadline:'2026-04-07T08:00:00Z'},
    {...base,dates:['2026-04-10'],status:'paused'},
    {...base,resourceId:'two',start:null},
    {...base,resourceId:'three'},
    {...base,resourceId:'missing',org:service.name},
  ];
  assert.deepEqual({...linkServices(events,directory)},{
    one:Date.parse('2026-04-08T14:30:00Z'),two:Date.parse('2026-04-08T23:00:00Z')
  });
  assert.equal(events[4].service,undefined);
  assert.equal(events[5].service,undefined);
});
