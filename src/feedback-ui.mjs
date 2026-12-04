import {projectCard,validSubmission} from './result-submission.mjs?v=feedback-1';
import {trackEvent} from './engagement-ui.mjs?v=engagement-1';
import {STAT_KEYS} from './data.mjs?v=semantic-v3-1';
const ENDPOINT='https://type-effectively-feedback.zcheilcz.workers.dev/submit';
const SITEKEY='0x4AAAAAAGf8CqpO6-itMz1_';
let apiPromise;
function loadTurnstile(){
  if(window.turnstile?.render)return Promise.resolve(window.turnstile);
  if(apiPromise)return apiPromise;
  apiPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async=true;
    const timer=setTimeout(()=>fail(),15000);
    function fail(){clearTimeout(timer);script.remove();apiPromise=null;reject(new Error('Verification could not load. Check your connection or content blocker and retry.'));}
    script.onerror=fail;
    script.onload=()=>{clearTimeout(timer);if(window.turnstile?.render)resolve(window.turnstile);else fail();};
    document.head.append(script);
  });
  return apiPromise;
}
export function mountResultFeedback(build,container){
  if(build.isSample===true)return;
  const panel=document.createElement('details');
  panel.className='result-feedback facet-panel';
  panel.innerHTML='<summary>Submit my result privately ↗</summary><form class="feedback-form"><p class="mini-note">Help improve the model. The maintainer receives only your Personality Card fields and optional feedback. No raw scores, share link, name, email, or account required. Please do not include identifying details in comments.</p><label>How well does this build represent you?<select name="fit"><option value="">Not rated</option><option value="5">5 — Extremely well</option><option value="4">4 — Mostly</option><option value="3">3 — Somewhat</option><option value="2">2 — Not much</option><option value="1">1 — Not at all</option></select></label><label>What felt right, wrong, or surprising? (Optional)<textarea name="feedback" maxlength="1000" rows="4" placeholder="Tell us what worked or what felt off…"></textarea></label><details><summary>Preview exactly what is shared from your card</summary><pre class="feedback-preview"></pre></details><label class="feedback-consent"><input name="consent" type="checkbox" required> I agree to send this card and my feedback privately to the project maintainer.</label><p class="mini-note">Cloudflare Turnstile verifies that submissions are human. It loads after you consent; verification tokens are not stored with your card. <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Privacy policy ↗</a></p><div class="feedback-verification"></div><p class="mini-note feedback-verification-status" aria-live="polite"></p><button class="outline-button" type="button" data-retry-verification hidden>Retry verification</button><button class="outline-button" type="submit" disabled>Submit result</button><p class="mini-note" role="status" aria-live="polite"></p></form>';
  container.append(panel);
  const form=panel.querySelector('form'),preview=panel.querySelector('pre'),status=form.querySelector('[role=status]'),button=form.querySelector('button[type=submit]'),consent=form.elements.consent,challenge=form.querySelector('.feedback-verification'),verifyStatus=form.querySelector('.feedback-verification-status'),retry=form.querySelector('[data-retry-verification]');
  const refresh=()=>{preview.textContent=JSON.stringify(projectCard(build,STAT_KEYS),null,2);};
  panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
  panel.querySelector('details').addEventListener('toggle',refresh);
  let requestId=null,lastPayload=null,token=null,widgetId=null,api=null,busy=false,complete=false,loading=false,epoch=0;
  const update=()=>{button.disabled=busy||complete||!consent.checked||!token;};
  const removeWidget=()=>{epoch++;token=null;if(widgetId!==null){api?.remove(widgetId);widgetId=null;}update();};
  const resetWidget=()=>{token=null;update();if(widgetId!==null){try{api.reset(widgetId);}catch{removeWidget();retry.hidden=false;}}};
  const startVerification=async()=>{
    if(loading||complete||!consent.checked||!panel.isConnected||widgetId!==null)return;
    loading=true;retry.hidden=true;verifyStatus.textContent='Checking verification…';
    const current=++epoch;
    try{
      api=await loadTurnstile();
      if(current!==epoch||!consent.checked||!panel.isConnected)return;
      widgetId=api.render(challenge,{sitekey:SITEKEY,action:'submit_feedback',appearance:'interaction-only',theme:'auto','response-field':false,
        callback:value=>{if(current!==epoch||complete)return;token=value;verifyStatus.textContent='Verification ready.';retry.hidden=true;update();},
        'expired-callback':()=>{if(current!==epoch||complete)return;token=null;verifyStatus.textContent='Verification expired. Renewing…';update();if(!busy)resetWidget();},
        'error-callback':()=>{if(current!==epoch||complete)return true;token=null;verifyStatus.textContent='Verification failed. Please retry.';retry.hidden=false;update();return true;},
        'timeout-callback':()=>{if(current!==epoch||complete)return;token=null;verifyStatus.textContent='Verification timed out. Please retry.';retry.hidden=false;update();}
      });
    }catch(error){if(current===epoch){verifyStatus.textContent=error.message||'Verification unavailable.';retry.hidden=false;}}
    finally{loading=false;update();if(current!==epoch&&consent.checked&&panel.isConnected&&!complete)void startVerification();}
  };
  consent.addEventListener('change',()=>{if(consent.checked)void startVerification();else{removeWidget();verifyStatus.textContent='';retry.hidden=true;}update();});
  retry.addEventListener('click',()=>{removeWidget();void startVerification();});
  const observer=new MutationObserver(()=>{if(!panel.isConnected){removeWidget();observer.disconnect();}});
  observer.observe(document.body,{childList:true,subtree:true});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(button.disabled||!form.reportValidity()||!token)return;
    const submittedToken=token;busy=true;update();status.textContent='Submitting…';
    try{
      const card=projectCard(build,STAT_KEYS),fit=form.elements.fit.value?Number(form.elements.fit.value):null,feedback=form.elements.feedback.value.trim();
      const body={card,fit,feedback},serialized=JSON.stringify(body);
      if(serialized!==lastPayload){requestId=crypto.randomUUID();lastPayload=serialized;}
      const payload={id:requestId,...body};
      if(!validSubmission(payload))throw new Error('This card could not be prepared for submission.');
      const response=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,turnstileToken:submittedToken}),credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
      const result=await response.json();
      if(!response.ok||!result.accepted)throw new Error(response.status===403?'Verification failed or expired. Retry after verification is ready.':response.status===429?'Daily submission limit reached. Try again tomorrow.':'Submission unavailable. Your card has not been confirmed; try again.');
      complete=true;trackEvent('feedback_confirmed');status.textContent='Result received. Thanks for helping improve Type Effectively!';
      for(const control of form.querySelectorAll('input,select,textarea,button'))control.disabled=true;
      button.textContent='Submitted';removeWidget();verifyStatus.textContent='';retry.hidden=true;observer.disconnect();
    }catch(error){status.textContent=error.message||'Submission failed. Please try again.';}
    finally{busy=false;if(!complete&&consent.checked){resetWidget();}update();}
  });
}
