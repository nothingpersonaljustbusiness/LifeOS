import {test,expect} from '@playwright/test';
import {flowStats,type FlowEvent} from '../src/team/flow';
import type {Task} from '../src/team/client';
const now=new Date('2026-12-14T12:00:00+03:00');
const e=(id:string,kind:FlowEvent['kind'],at:string,extra:Partial<FlowEvent>={}):FlowEvent=>({id,task_id:id,project_id:'p',kind,at,actor_id:'creator',owner_id:'owner',direction:'PR',started_at:'2026-12-12T12:00:00+03:00',task_created_at:'2026-12-10T12:00:00+03:00',...extra});
test('flow counts calendar days, unique accepted tasks and known durations',()=>{
 const events=[e('a','created','2026-12-08T00:00:00+03:00'),e('b','created','2026-12-08T01:00:00+03:00'),e('old','created','2026-12-07T23:59:00+03:00'),e('x','completed','2026-12-13T12:00:00+03:00',{task_id:'a'}),e('y','completed','2026-12-14T12:00:00+03:00',{task_id:'a'}),e('z','completed','2026-12-14T12:00:00+03:00',{started_at:null})];
 const s=flowStats(events,[],7,'',now);expect(s.created).toBe(2);expect(s.completed).toBe(2);expect(s.cycle).toBe(2);expect(s.cycleSamples).toBe(1);expect(s.regularity).toBeCloseTo(100/7);expect(s.bars[0].day).toBe('2026-12-08');
 expect(flowStats(events,[],7,'creator',now).created).toBe(2);expect(flowStats(events,[],7,'creator',now).completed).toBe(0);expect(flowStats(events,[],7,'owner',now,'SMM').completed).toBe(0);
});
test('flow does not invent missing dates or reward repeated closure',()=>{
 expect(flowStats([],[],14,'',now).cycle).toBeNull();
 const tasks=[{id:'a',status:'doing',owner_id:'owner',direction:'PR',started_at:'2026-12-12T12:00:00+03:00'},{id:'b',status:'review',owner_id:'owner',direction:'SMM',started_at:null}] as Task[];
 const s=flowStats([],tasks,14,'owner',now,'PR');expect(s.wip).toBe(1);expect(s.age).toBe(2);
 const events=[e('one','completed','2026-12-13T12:00:00+03:00',{task_id:'a',owner_id:'former'}),e('two','completed','2026-12-14T12:00:00+03:00',{task_id:'a'})];expect(flowStats(events,[],7,'former',now).completed).toBe(0);expect(flowStats(events,[],7,'owner',now).completed).toBe(1);
});
