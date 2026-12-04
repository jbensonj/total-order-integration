export async function api(path, method='GET', data, expectedUid, signal) {
  const result = await fetch('/api/'+path,{
    method, credentials:'same-origin', cache:'no-store', signal,
    headers:{...(method==='GET' ? {} : {'Content-Type':'application/json','X-TOI-Request':'1'}), ...(expectedUid ? {'X-TOI-Account':expectedUid} : {})},
    body:data===undefined ? undefined : JSON.stringify(data),
  });
  const value = await result.json().catch(()=>({error:'The account service could not be reached.'}));
  if (!result.ok) throw Error(value.error || 'The request could not be completed.');
  return value;
}
