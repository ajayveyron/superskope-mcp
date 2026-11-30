#!/usr/bin/env node
import {createInterface} from 'node:readline';
import {SuperSkope} from './superskope.mjs';
import {createCustomerMCP} from './customer-mcp.mjs';
// Stdio MCP server. Write tools follow the API key's scopes; the MCP client's per-tool approval is the confirmation.
// SUPERSKOPE_MCP_READ_ONLY=1 offers read tools only. SUPERSKOPE_MCP_LIFECYCLE=1 adds phone pairing, QR and disconnect tools.
const on=name=>/^(1|true|yes)$/i.test(process.env[name]||'');
const client=new SuperSkope({origin:process.env.SUPERSKOPE_ORIGIN,apiKey:process.env.SUPERSKOPE_API_KEY});
const mcp=createCustomerMCP({client,readOnly:on('SUPERSKOPE_MCP_READ_ONLY'),lifecycle:on('SUPERSKOPE_MCP_LIFECYCLE')});
const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
// 8 MiB per line leaves room for a base64 attachment up to 5 MiB.
for await(const line of lines){if(line.length>8*1024*1024){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Request too large.'}})+'\n');continue;}let message,r;try{message=JSON.parse(line);}catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error.'}})+'\n');continue;}r=Array.isArray(message)?{jsonrpc:'2.0',id:null,error:{code:-32600,message:'Batch requests are not supported.'}}:await mcp.handle(message);if(r)process.stdout.write(JSON.stringify(r)+'\n');}
