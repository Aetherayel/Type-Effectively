export const ACTION='submit_feedback';
export const HOSTNAME='aetherayel.github.io';
export const validToken=token=>typeof token==='string'&&token.length>0&&token.length<=2048&&token.trim()===token;

// Tokens are single use. Never log or store the token, client IP, or secret.
export async function verifyTurnstile(token,secret,fetcher=fetch){
  if(!validToken(token)||typeof secret!=='string'||!secret)return false;
  try{
    const response=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({secret,response:token}),
      signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)return false;
    const r=await response.json();
    return r?.success===true&&r.hostname===HOSTNAME&&r.action===ACTION;
  }catch{return false;}
}
