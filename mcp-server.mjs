#!/usr/bin/env node
import {createInterface} from 'node:readline';
import {SuperSkope} from './superskope.mjs';
import {createCustomerMCP} from './customer-mcp.mjs';
// Read-only stdio server. This file never enables writes from environment variables.
const client=new SuperSkope({origin:process.env.SUPERSKOPE_ORIGIN,apiKey:process.env.SUPERSKOPE_API_KEY});
const mcp=createCustomerMCP({client});
const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of lines){if(line.length>65536){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Request too large.'}})+'\n');continue;}let r;try{r=await mcp.handle(JSON.parse(line));}catch{r={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error.'}};}if(r)process.stdout.write(JSON.stringify(r)+'\n');}
