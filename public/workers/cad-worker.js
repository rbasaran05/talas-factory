importScripts('/vendor/occt/occt-import-js.js');
self.onmessage=async({data})=>{try{
  const occt=await occtimportjs({locateFile:path=>'/vendor/occt/'+path});
  const params={linearUnit:'millimeter',linearDeflectionType:'bounding_box_ratio',linearDeflection:0.001,angularDeflection:0.3};
  const result=['step','stp'].includes(data.ext)?occt.ReadStepFile(new Uint8Array(data.bytes),params):occt.ReadIgesFile(new Uint8Array(data.bytes),params);
  if(!result.success||!result.meshes?.length)throw Error('CAD dosyası çözümlenemedi. Dosyayı STEP AP214/AP242 veya STL olarak yeniden dışa aktarın.');
  let triangles=0;const meshes=result.meshes.map(m=>{triangles+=m.index.array.length/3;if(triangles>300000)throw Error('300.000 üçgen sınırı aşıldı. Daha sade bir model yükleyin.');return {faces:(m.brep_faces||[]).map(({first,last})=>({first,last})),positions:new Float32Array(m.attributes.position.array),indices:new Uint32Array(m.index.array)};});
  self.postMessage({meshes},meshes.flatMap(m=>[m.positions.buffer,m.indices.buffer]));
}catch(e){self.postMessage({error:e?.message||'CAD dosyası okunamadı.'});}};
