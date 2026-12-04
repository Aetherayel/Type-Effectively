import {projectCard,validSubmission} from './result-submission.mjs?v=feedback-1';
import {STAT_KEYS} from './data.mjs?v=semantic-v3-1';
const ENDPOINT='https://type-effectively-feedback.zcheilcz.workers.dev/submit';
export function mountResultFeedback(build,container){
  if(build.isSample===true)return;
  const panel=document.createElement('details');
  panel.className='result-feedback facet-panel';
  panel.innerHTML='<summary>Submit my result privately ↗</summary><form class="feedback-form"><p class="mini-note">Help improve the model. The maintainer receives only your Personality Card fields and optional feedback. No raw scores, share link, name, email, or account required. Please do not include identifying details in comments.</p><label>How well does this build represent you?<select name="fit"><option value="">Not rated</option><option value="5">5 — Extremely well</option><option value="4">4 — Mostly</option><option value="3">3 — Somewhat</option><option value="2">2 — Not much</option><option value="1">1 — Not at all</option></select></label><label>What felt right, wrong, or surprising? (Optional)<textarea name="feedback" maxlength="1000" rows="4" placeholder="Tell us what worked or what felt off…"></textarea></label><details><summary>Preview exactly what is shared from your card</summary><pre class="feedback-preview"></pre></details><label class="feedback-consent"><input type="checkbox" required> I agree to send this card and my feedback privately to the project maintainer.</label><button class="outline-button" type="submit">Submit result</button><p class="mini-note" role="status" aria-live="polite"></p></form>';
  container.append(panel);
  const form=panel.querySelector('form'),preview=panel.querySelector('pre'),status=form.querySelector('[role=status]'),button=form.querySelector('button');
  const refresh=()=>{preview.textContent=JSON.stringify(projectCard(build,STAT_KEYS),null,2);};
  panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
  panel.querySelector('details').addEventListener('toggle',refresh);
  let requestId=null,lastPayload=null;
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(button.disabled||!form.reportValidity())return;
    try{
      const card=projectCard(build,STAT_KEYS),fit=form.elements.fit.value?Number(form.elements.fit.value):null,feedback=form.elements.feedback.value.trim();
      const body={card,fit,feedback},serialized=JSON.stringify(body);
      if(serialized!==lastPayload){requestId=crypto.randomUUID();lastPayload=serialized;}
      const payload={id:requestId,...body};
      if(!validSubmission(payload))throw new Error('This card could not be prepared for submission.');
      button.disabled=true;status.textContent='Submitting…';
      const response=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
      if(!response.ok||!(await response.json()).accepted)throw new Error('Submission unavailable. Your card has not been confirmed; try again.');
      status.textContent='Result received. Thanks for helping improve Type Effectively!';
      for(const control of form.querySelectorAll('input,select,textarea,button'))control.disabled=true;
      button.textContent='Submitted';
    }catch(error){button.disabled=false;status.textContent=error.message||'Submission failed. Please try again.';}
  });
}
