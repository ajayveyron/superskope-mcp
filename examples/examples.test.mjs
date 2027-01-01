import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {examplePages,createReport,readGroups} from './unanswered-groups.mjs';
import {scenarios,evaluate} from './reply-benchmark.mjs';

test('two fictional pages, one window and no customer message bodies in the report',async()=>{
 const pages=examplePages();
 const starts=[];
 const report=await readGroups('ss_api_fictional',async(url,init)=>{
  assert.equal(init.method,'GET');
  const q=new URL(url).searchParams;
  starts.push([q.get('offset'),Number(q.get('until'))]);
  return Response.json(pages[Number(q.get('offset'))]);
 },pages[0].until);
 assert.deepEqual(starts,[['0',pages[0].until],['1',pages[0].until]]);
 assert.equal(report.matches,2);
 assert.match(report.coverage,/Partial/);
 assert.doesNotMatch(JSON.stringify(report),/Which gate|proof ready/);
});

test('a failed page or changing window cannot return an empty list',async()=>{
 const [first,second]=examplePages();
 const report=createReport();
 report.add(first);
 assert.throws(()=>report.finish(),/Incomplete/);
 assert.throws(()=>report.add({...second,since:second.since-1}),/inbox changed/);
 await assert.rejects(readGroups('ss_api_fictional',async()=>new Response(null,{status:403})),/HTTP 403/);
});

test('collections are read-only and the workflow is inactive',()=>{
 const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
 const collection=read('superskope.postman_collection.json');
 assert.equal(collection.item.length,3);
 assert.ok(collection.item.every(x=>x.request.method==='GET'));
 const workflow=read('unanswered-groups.n8n.json');
 assert.ok(!workflow.active);
 const http=workflow.nodes.filter(n=>n.type==='n8n-nodes-base.httpRequest');
 assert.equal(http.length,1);
 assert.equal(http[0].parameters.method||'GET','GET');
});

test('benchmark labels reproduce the published counts',()=>{
 assert.equal(scenarios().length,100);
 assert.deepEqual(evaluate(),{found:30,missed:20,unnecessary:20,correctlySkipped:30});
});
