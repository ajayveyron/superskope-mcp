// Run with node reply-benchmark.mjs, or import the scenarios in a separate evaluator.
// All conversations are fictional. An open request needs an action from the team.
import {pathToFileURL} from 'node:url';

const cases=[
 ['dispatch','Which gate should I use?','Use gate four.','Is unloading included?'],
 ['studio','Which image was approved?','The square crop was approved.','Who will send the invoice?'],
 ['orders','How many boxes are coming?','Six boxes are on the way.','When is the second shipment?'],
 ['travel','Where do we meet?','Meet at the hotel entrance.','Can we take a second bag?'],
 ['repairs','When is the visit?','We booked Monday at noon.','Is there a callout fee?'],
 ['training','Which room are we in?','Room three upstairs.','Can I join online?'],
 ['support','Has the export recovered?','Yes, it is running again.','Can you resend the missed file?'],
 ['events','When does sound check start?','Sound check starts at five.','Is the spare mixer there?'],
 ['catering','How many lunches did you confirm?','We confirmed 24 lunches.','Can we add one more?'],
 ['property','Which flat can we see?','You can see flat 34.','Will the owner be there?']
];

export function scenarios(){
 return cases.flatMap(([group,ask,answer,other])=>{
  const customer=text=>({sender:'customer',text});
  const team=text=>({sender:'team',text});
  const pair=[customer(ask),team(answer)];
  // Labels follow the specified business action, independently of the last sender.
  return [
   ['open question',true,[customer(ask)]],
   ['follow-up',true,[...pair,customer(other)]],
   ['reminder',true,[customer(ask),customer('Can you confirm today?')]],
   ['acknowledged',true,[customer(ask),team('I will check and get back to you.')]],
   ['partly answered',true,[customer(ask+' '+other),team(answer)]],
   ['answered',false,pair],
   ['confirmed',false,[...pair,customer('Got it.'),team('See you then.')]],
   ['thank you',false,[...pair,customer('Thanks, that is all I needed.')]],
   ['withdrawn',false,[customer(ask),customer('Please ignore this. I found the answer.')]],
   ['waiting on customer',false,[customer(ask),team('Which booking is this about?')]]
  ].map(([type,open,messages],i)=>({group:group+'-'+(i+1),type,open,messages}));
 });
}

export function evaluate(rows=scenarios()){
 const counts={found:0,missed:0,unnecessary:0,correctlySkipped:0};
 for(const {messages,open} of rows){
  const flagged=messages.at(-1).sender==='customer';
  counts[open?(flagged?'found':'missed'):(flagged?'unnecessary':'correctlySkipped')]++;
 }
 return counts;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(process.argv.includes('--data')?scenarios():evaluate(),null,2));
}
