import {findBuilds} from './search.mjs';
import {farmingRoutes} from './farming.mjs';
import {modelFor} from './models.mjs';

self.onmessage=({data})=>{
  try {
    const model=modelFor(data.gear);
    if(data.action==='builds') {
      const result=findBuilds(data.discs,model,data.filter);
      self.postMessage({result,benchmark:model.benchmark,idealSets:model.idealSets});
    } else {
      const routes=farmingRoutes(data.discs,model,data.filter,data.builds,data.goal,
        slot=>self.postMessage({progress:slot}));
      self.postMessage({routes});
    }
  } catch(error) {self.postMessage({error:error.message});}
};
