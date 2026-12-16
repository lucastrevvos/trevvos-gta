// Read public WMS service metadata only. Does not retrieve imagery.
const endpoints=[
 ['PMF','https://geofloripa.pmf.sc.gov.br/geoserver/Geoportal/ows'],
 ['SIGSC','https://sigsc.sc.gov.br/sigserver/SIGSC/wms']
]
for(const [name,endpoint] of endpoints){
  const url=new URL(endpoint)
  url.searchParams.set('service','WMS')
  url.searchParams.set('request','GetCapabilities')
  url.searchParams.set('version','1.3.0')
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{Accept:'application/xml,text/xml,*/*'}})
    if(!response.ok)throw Error('HTTP '+response.status)
    const xml=await response.text()
    if(!/<(?:\w+:)?WMS_Capabilities\b|<WMT_MS_Capabilities\b/.test(xml))throw Error('Not a WMS capabilities response')
    const relevant=xml.match(/<(?:Name|Title|Abstract|AccessConstraints|Fees)>[^<]*(?:orto|arbor|veget|praça|praca|mobili|jardim|canteir|licen|restri)[^<]*<\/(?:Name|Title|Abstract|AccessConstraints|Fees)>/gi)??[]
    console.log(JSON.stringify({name,url:url.href,status:response.status,metadata:relevant.map(v=>v.replace(/<[^>]+>/g,'')),accessConstraints:xml.match(/<AccessConstraints>[^<]*<\/AccessConstraints>/gi)??[],note:'Confirm layer-specific terms, dates and CRS before reuse.'},null,2))
  }catch(error){
    console.error(JSON.stringify({name,url:url.href,error:String(error)}))
    process.exitCode=1
  }
}
